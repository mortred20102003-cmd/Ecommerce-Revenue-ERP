import { Router, Request, Response } from 'express';
import { poolPromise, logAudit, sql } from '../config/db';

const router = Router();

router.get('/payments', async (_req: Request, res: Response) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query(`
      SELECT TOP 40
        PaymentID, OrderNumber, GatewayProvider, PaymentMethod, GatewayReference,
        Amount, PaymentStatus,
        CONVERT(VARCHAR(16), PaidAt, 120) AS PaidAt,
        CONVERT(VARCHAR(16), CreatedAt, 120) AS CreatedAt
      FROM dbo.Payments
      ORDER BY CreatedAt DESC, PaymentID DESC
    `);
    res.json(result.recordset);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/orders/customer/:customerId', async (req: Request, res: Response) => {
  const customerId = Number(req.params.customerId);
  try {
    const pool = await poolPromise;
    const result = await pool
      .request()
      .input('CustomerID', sql.Int, customerId)
      .query(`
        SELECT 
          f.RevenueID, f.OrderNumber, f.OrderStatus, f.PaymentStatus,
          f.PaymentGatewayRef, f.ShippingAddress, f.ContactPhone,
          CONVERT(VARCHAR(10), d.FullDate, 23) AS OrderDate,
          p.ProductName, p.Category, ch.ChannelName, ch.PaymentMethod,
          f.QuantitySold, f.NetRevenue
        FROM dbo.FactRevenue f
        INNER JOIN dbo.DimDate d ON f.DateID = d.DateID
        INNER JOIN dbo.DimProduct p ON f.ProductID = p.ProductID
        INNER JOIN dbo.DimChannel ch ON f.ChannelID = ch.ChannelID
        WHERE f.CustomerID = @CustomerID
        ORDER BY f.CreatedAt DESC
      `);
    res.json(result.recordset);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/orders/checkout', async (req: Request, res: Response) => {
  const { customerId, channelId, paymentMethod, shippingAddress, contactPhone, items } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Cart is empty.' });
    return;
  }
  if (!shippingAddress || !contactPhone) {
    res.status(400).json({ error: 'Shipping address and contact phone are required.' });
    return;
  }

  try {
    const pool = await poolPromise;
    const chRes = await pool
      .request()
      .input('PaymentMethod', sql.NVarChar(50), paymentMethod || 'GCash')
      .query(`SELECT TOP 1 ChannelID, PaymentMethod FROM dbo.DimChannel WHERE PaymentMethod = @PaymentMethod`);

    const resolvedChannelId = chRes.recordset[0]?.ChannelID || channelId || 1;
    const resolvedMethod = chRes.recordset[0]?.PaymentMethod || paymentMethod || 'GCash';
    const orderNumber = `PC-${Date.now().toString().slice(-6)}`;
    const gatewayProvider =
      resolvedMethod === 'Maya'
        ? 'Maya Business Sandbox'
        : resolvedMethod === 'GCash'
        ? 'GCash Direct Sandbox'
        : resolvedMethod === 'Credit Card'
        ? 'Visa / Mastercard 3DS Sandbox'
        : resolvedMethod === 'Bank Transfer'
        ? 'InstaPay / PESONet'
        : 'Cash on Delivery';

    const gatewayRef = `${resolvedMethod.replace(/\s+/g, '').toUpperCase()}-${Math.floor(
      100000 + Math.random() * 900000
    )}`;

    const today = new Date().toISOString().slice(0, 10);
    let totalOrderAmount = 0;

    for (const item of items) {
      const subtotal = item.unitPrice * item.quantity;
      const tax = Number((subtotal * 0.12).toFixed(2));
      totalOrderAmount += subtotal + tax;

      await pool
        .request()
        .input('OrderNumber', sql.NVarChar(50), orderNumber)
        .input('SaleDate', sql.Date, today)
        .input('ProductID', sql.Int, item.productId)
        .input('CustomerID', sql.Int, customerId || 1)
        .input('ChannelID', sql.Int, resolvedChannelId)
        .input('QuantitySold', sql.Int, item.quantity)
        .input('UnitPrice', sql.Decimal(12, 2), item.unitPrice)
        .input('DiscountAmount', sql.Decimal(12, 2), 0)
        .input('TaxAmount', sql.Decimal(12, 2), tax)
        .input('OrderStatus', sql.NVarChar(30), 'Pending')
        .input('PaymentStatus', sql.NVarChar(20), 'Pending')
        .input('PaymentGatewayRef', sql.NVarChar(100), gatewayRef)
        .input('ShippingAddress', sql.NVarChar(300), shippingAddress)
        .input('ContactPhone', sql.NVarChar(50), contactPhone)
        .input('ProcessedByUserID', sql.Int, null)
        .execute('dbo.sp_RecordRevenueTransaction');
    }

    await pool
      .request()
      .input('OrderNumber', sql.NVarChar(50), orderNumber)
      .input('GatewayProvider', sql.NVarChar(50), gatewayProvider)
      .input('PaymentMethod', sql.NVarChar(50), resolvedMethod)
      .input('GatewayReference', sql.NVarChar(100), gatewayRef)
      .input('Amount', sql.Decimal(12, 2), Number(totalOrderAmount.toFixed(2)))
      .query(`
        INSERT INTO dbo.Payments (OrderNumber, GatewayProvider, PaymentMethod, GatewayReference, Amount, PaymentStatus)
        VALUES (@OrderNumber, @GatewayProvider, @PaymentMethod, @GatewayReference, @Amount, 'Pending')
      `);

    await logAudit(
      pool,
      null,
      'Customer',
      'CHECKOUT_PENDING',
      'FactRevenue',
      `Created pending order ${orderNumber} via ${resolvedMethod} (${gatewayRef}).`
    );

    res.status(201).json({
      orderNumber,
      gatewayProvider,
      paymentMethod: resolvedMethod,
      gatewayRef,
      totalAmount: Number(totalOrderAmount.toFixed(2)),
      orderStatus: 'Pending',
      paymentStatus: 'Pending',
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/payments/:orderNumber/webhook', async (req: Request, res: Response) => {
  const { orderNumber } = req.params;
  const { outcome } = req.body;
  try {
    const pool = await poolPromise;

    if (outcome === 'Paid') {
      await pool
        .request()
        .input('OrderNumber', sql.NVarChar(50), orderNumber)
        .query(`
          UPDATE dbo.Payments SET PaymentStatus = 'Paid', PaidAt = SYSDATETIME() WHERE OrderNumber = @OrderNumber;
          UPDATE dbo.FactRevenue SET PaymentStatus = 'Paid', OrderStatus = 'Confirmed' WHERE OrderNumber = @OrderNumber;
        `);

      await logAudit(
        pool,
        null,
        'PaymentGateway',
        'PAYMENT_CONFIRMED',
        'Payments',
        `Gateway confirmed payment for ${orderNumber}. Order moved to Confirmed.`
      );

      res.json({ orderNumber, paymentStatus: 'Paid', orderStatus: 'Confirmed' });
    } else {
      const rows = await pool
        .request()
        .input('OrderNumber', sql.NVarChar(50), orderNumber)
        .query(`SELECT ProductID, QuantitySold FROM dbo.FactRevenue WHERE OrderNumber = @OrderNumber`);

      for (const row of rows.recordset) {
        await pool
          .request()
          .input('ProductID', sql.Int, row.ProductID)
          .input('Qty', sql.Int, row.QuantitySold)
          .input('Ref', sql.NVarChar(50), orderNumber)
          .query(`
            UPDATE dbo.DimProduct SET StockQty = StockQty + @Qty WHERE ProductID = @ProductID;
            INSERT INTO dbo.InventoryMovements (ProductID, MovementType, QuantityChange, ReferenceNumber)
            VALUES (@ProductID, 'Payment Failed - Restored', @Qty, @Ref);
          `);
      }

      await pool
        .request()
        .input('OrderNumber', sql.NVarChar(50), orderNumber)
        .query(`
          UPDATE dbo.Payments SET PaymentStatus = 'Failed' WHERE OrderNumber = @OrderNumber;
          UPDATE dbo.FactRevenue SET PaymentStatus = 'Failed', OrderStatus = 'Cancelled' WHERE OrderNumber = @OrderNumber;
        `);

      await logAudit(
        pool,
        null,
        'PaymentGateway',
        'PAYMENT_FAILED',
        'Payments',
        `Payment failed for ${orderNumber}. Allocated stock restored.`
      );

      res.json({ orderNumber, paymentStatus: 'Failed', orderStatus: 'Cancelled' });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/orders/:orderNumber/payment', async (req: Request, res: Response) => {
  const { orderNumber } = req.params;
  const { paymentStatus, userId, userRole } = req.body;
  try {
    const pool = await poolPromise;

    if (paymentStatus === 'Refunded') {
      const rows = await pool
        .request()
        .input('OrderNumber', sql.NVarChar(50), orderNumber)
        .query(`SELECT ProductID, QuantitySold FROM dbo.FactRevenue WHERE OrderNumber = @OrderNumber AND PaymentStatus <> 'Refunded'`);

      for (const row of rows.recordset) {
        await pool
          .request()
          .input('ProductID', sql.Int, row.ProductID)
          .input('Qty', sql.Int, row.QuantitySold)
          .input('Ref', sql.NVarChar(50), orderNumber)
          .input('UserID', sql.Int, userId || null)
          .query(`
            UPDATE dbo.DimProduct SET StockQty = StockQty + @Qty WHERE ProductID = @ProductID;
            INSERT INTO dbo.InventoryMovements (ProductID, MovementType, QuantityChange, ReferenceNumber, PerformedByUserID)
            VALUES (@ProductID, 'Order Refunded', @Qty, @Ref, @UserID);
          `);
      }

      await pool
        .request()
        .input('OrderNumber', sql.NVarChar(50), orderNumber)
        .query(`
          UPDATE dbo.Payments SET PaymentStatus = 'Refunded' WHERE OrderNumber = @OrderNumber;
          UPDATE dbo.FactRevenue SET PaymentStatus = 'Refunded', OrderStatus = 'Cancelled' WHERE OrderNumber = @OrderNumber;
        `);
    } else {
      await pool
        .request()
        .input('OrderNumber', sql.NVarChar(50), orderNumber)
        .input('PaymentStatus', sql.NVarChar(20), paymentStatus)
        .query(`
          UPDATE dbo.Payments
          SET PaymentStatus = @PaymentStatus,
              PaidAt = CASE WHEN @PaymentStatus = 'Paid' THEN SYSDATETIME() ELSE PaidAt END
          WHERE OrderNumber = @OrderNumber;

          UPDATE dbo.FactRevenue SET PaymentStatus = @PaymentStatus WHERE OrderNumber = @OrderNumber;
        `);
    }

    await logAudit(
      pool,
      userId || null,
      userRole || 'Admin',
      'PAYMENT_STATUS',
      'Payments',
      `Updated payment status of ${orderNumber} to ${paymentStatus}`
    );
    res.json({ message: 'Payment status updated' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/orders/:orderNumber/status', async (req: Request, res: Response) => {
  const { orderNumber } = req.params;
  const { status, userId, userRole } = req.body;
  try {
    const pool = await poolPromise;

    if (status === 'Cancelled') {
      const existing = await pool
        .request()
        .input('OrderNumber', sql.NVarChar(50), orderNumber)
        .query(`SELECT ProductID, QuantitySold FROM dbo.FactRevenue WHERE OrderNumber = @OrderNumber AND OrderStatus <> 'Cancelled'`);

      for (const row of existing.recordset) {
        await pool
          .request()
          .input('ProductID', sql.Int, row.ProductID)
          .input('Qty', sql.Int, row.QuantitySold)
          .input('Ref', sql.NVarChar(50), orderNumber)
          .input('UserID', sql.Int, userId || null)
          .query(`
            UPDATE dbo.DimProduct SET StockQty = StockQty + @Qty WHERE ProductID = @ProductID;
            INSERT INTO dbo.InventoryMovements (ProductID, MovementType, QuantityChange, ReferenceNumber, PerformedByUserID)
            VALUES (@ProductID, 'Order Cancelled', @Qty, @Ref, @UserID);
          `);
      }
    }

    await pool
      .request()
      .input('OrderNumber', sql.NVarChar(50), orderNumber)
      .input('Status', sql.NVarChar(30), status)
      .query('UPDATE dbo.FactRevenue SET OrderStatus = @Status WHERE OrderNumber = @OrderNumber');

    await logAudit(pool, userId || null, userRole || 'Admin', 'ORDER_STATUS', 'FactRevenue', `Updated ${orderNumber} to ${status}`);
    res.json({ message: 'Order status updated' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/transactions', async (req: Request, res: Response) => {
  const {
    orderNumber, saleDate, productId, customerId, channelId,
    quantitySold, unitPrice, discountAmount, taxAmount,
    processedByUserId, userRole,
  } = req.body;

  try {
    const pool = await poolPromise;
    const posRef = `POS-TXN-${Math.floor(100000 + Math.random() * 900000)}`;
    const result = await pool
      .request()
      .input('OrderNumber', sql.NVarChar(50), orderNumber)
      .input('SaleDate', sql.Date, saleDate)
      .input('ProductID', sql.Int, productId)
      .input('CustomerID', sql.Int, customerId)
      .input('ChannelID', sql.Int, channelId)
      .input('QuantitySold', sql.Int, quantitySold)
      .input('UnitPrice', sql.Decimal(12, 2), unitPrice)
      .input('DiscountAmount', sql.Decimal(12, 2), discountAmount ?? 0)
      .input('TaxAmount', sql.Decimal(12, 2), taxAmount ?? 0)
      .input('OrderStatus', sql.NVarChar(30), 'Confirmed')
      .input('PaymentStatus', sql.NVarChar(20), 'Paid')
      .input('PaymentGatewayRef', sql.NVarChar(100), posRef)
      .input('ShippingAddress', sql.NVarChar(300), 'Showroom Pickup')
      .input('ContactPhone', sql.NVarChar(50), 'Walk-In POS')
      .input('ProcessedByUserID', sql.Int, processedByUserId ?? null)
      .execute('dbo.sp_RecordRevenueTransaction');

    await logAudit(pool, processedByUserId || null, userRole || 'Admin', 'POS_SALE', 'FactRevenue', `Recorded POS sale ${orderNumber}`);
    res.status(201).json({
      message: 'Transaction recorded',
      revenueId: result.recordset[0]?.NewRevenueID ?? null,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;