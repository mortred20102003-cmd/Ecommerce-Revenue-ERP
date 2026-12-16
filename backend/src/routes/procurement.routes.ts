import { Router, Request, Response } from 'express';
import { poolPromise, logAudit, sql } from '../config/db';

const router = Router();

router.get('/suppliers', async (_req: Request, res: Response) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query('SELECT * FROM dbo.Suppliers ORDER BY SupplierName');
    res.json(result.recordset);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/suppliers', async (req: Request, res: Response) => {
  const { supplierName, contactPerson, email, phone, leadTimeDays, userId, userRole } = req.body;
  try {
    const pool = await poolPromise;
    await pool
      .request()
      .input('SupplierName', sql.NVarChar(200), supplierName)
      .input('ContactPerson', sql.NVarChar(150), contactPerson)
      .input('Email', sql.NVarChar(200), email)
      .input('Phone', sql.NVarChar(50), phone)
      .input('LeadTimeDays', sql.Int, Number(leadTimeDays || 3))
      .query(`
        INSERT INTO dbo.Suppliers (SupplierName, ContactPerson, Email, Phone, LeadTimeDays)
        VALUES (@SupplierName, @ContactPerson, @Email, @Phone, @LeadTimeDays)
      `);
    await logAudit(pool, userId || null, userRole || 'Admin', 'ADD_SUPPLIER', 'Suppliers', `Added supplier ${supplierName}`);
    res.status(201).json({ message: 'Supplier added' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/purchase-orders', async (_req: Request, res: Response) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query(`
      SELECT 
        po.PurchaseOrderID, po.PONumber, s.SupplierName, po.Status, po.TotalCost,
        CONVERT(VARCHAR(10), po.CreatedAt, 23) AS OrderDate,
        CONVERT(VARCHAR(10), po.ReceivedAt, 23) AS ReceivedDate,
        (
          SELECT STRING_AGG(p.ProductName + ' (x' + CAST(poi.QuantityOrdered AS VARCHAR) + ')', ', ')
          FROM dbo.PurchaseOrderItems poi
          INNER JOIN dbo.DimProduct p ON poi.ProductID = p.ProductID
          WHERE poi.PurchaseOrderID = po.PurchaseOrderID
        ) AS ItemsSummary
      FROM dbo.PurchaseOrders po
      INNER JOIN dbo.Suppliers s ON po.SupplierID = s.SupplierID
      ORDER BY po.CreatedAt DESC
    `);
    res.json(result.recordset);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/purchase-orders', async (req: Request, res: Response) => {
  const { supplierId, productId, quantityOrdered, unitCost, userId, userRole } = req.body;
  try {
    const pool = await poolPromise;
    const poNumber = `PO-2026-${Math.floor(100 + Math.random() * 899)}`;
    const qty = Number(quantityOrdered);
    const cost = Number(unitCost);

    const poRes = await pool
      .request()
      .input('PONumber', sql.NVarChar(50), poNumber)
      .input('SupplierID', sql.Int, Number(supplierId))
      .input('TotalCost', sql.Decimal(12, 2), qty * cost)
      .input('UserID', sql.Int, userId || null)
      .query(`
        INSERT INTO dbo.PurchaseOrders (PONumber, SupplierID, Status, TotalCost, CreatedByUserID)
        OUTPUT INSERTED.PurchaseOrderID
        VALUES (@PONumber, @SupplierID, 'Ordered', @TotalCost, @UserID)
      `);

    await pool
      .request()
      .input('POID', sql.Int, poRes.recordset[0].PurchaseOrderID)
      .input('ProductID', sql.Int, Number(productId))
      .input('Qty', sql.Int, qty)
      .input('UnitCost', sql.Decimal(12, 2), cost)
      .query(`
        INSERT INTO dbo.PurchaseOrderItems (PurchaseOrderID, ProductID, QuantityOrdered, UnitCost)
        VALUES (@POID, @ProductID, @Qty, @UnitCost)
      `);

    await logAudit(pool, userId || null, userRole || 'Admin', 'CREATE_PO', 'PurchaseOrders', `Created ${poNumber} for ${qty} units.`);
    res.status(201).json({ message: 'Purchase Order created', poNumber });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/purchase-orders/:id/receive', async (req: Request, res: Response) => {
  const poId = Number(req.params.id);
  const { userId } = req.body;
  try {
    const pool = await poolPromise;
    await pool
      .request()
      .input('PurchaseOrderID', sql.Int, poId)
      .input('ReceivedByUserID', sql.Int, userId || null)
      .execute('dbo.sp_ReceivePurchaseOrder');

    res.json({ message: 'Purchase Order received and inventory updated' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;