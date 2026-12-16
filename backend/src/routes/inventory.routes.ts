import { Router, Request, Response } from 'express';
import { poolPromise, logAudit, sql } from '../config/db';

const router = Router();

router.get('/products', async (req: Request, res: Response) => {
  const isOwner = req.query.role === 'SuperAdmin';
  try {
    const pool = await poolPromise;
    const cols = isOwner
      ? 'ProductID, SKU, ProductName, Category, Brand, SpecSummary, SocketType, RamType, FormFactor, Wattage, LengthMM, UnitCost, SellingPrice, StockQty, MinStockLevel'
      : 'ProductID, SKU, ProductName, Category, Brand, SpecSummary, SocketType, RamType, FormFactor, Wattage, LengthMM, SellingPrice, StockQty, MinStockLevel';

    const result = await pool
      .request()
      .query(`SELECT ${cols} FROM dbo.DimProduct ORDER BY Category, ProductName`);
    res.json(result.recordset);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/products', async (req: Request, res: Response) => {
  const {
    sku, productName, category, brand, specSummary,
    socketType, ramType, formFactor, wattage, lengthMM,
    unitCost, sellingPrice, stockQty, minStockLevel, userId, userRole,
  } = req.body;

  try {
    const pool = await poolPromise;
    const insertRes = await pool
      .request()
      .input('SKU', sql.NVarChar(50), sku)
      .input('ProductName', sql.NVarChar(200), productName)
      .input('Category', sql.NVarChar(100), category)
      .input('Brand', sql.NVarChar(100), brand)
      .input('SpecSummary', sql.NVarChar(250), specSummary)
      .input('SocketType', sql.NVarChar(30), socketType || null)
      .input('RamType', sql.NVarChar(20), ramType || null)
      .input('FormFactor', sql.NVarChar(30), formFactor || null)
      .input('Wattage', sql.Int, Number(wattage || 0))
      .input('LengthMM', sql.Int, lengthMM ? Number(lengthMM) : null)
      .input('UnitCost', sql.Decimal(12, 2), Number(unitCost || 0))
      .input('SellingPrice', sql.Decimal(12, 2), Number(sellingPrice))
      .input('StockQty', sql.Int, Number(stockQty ?? 10))
      .input('MinStockLevel', sql.Int, Number(minStockLevel ?? 5))
      .query(`
        INSERT INTO dbo.DimProduct (
          SKU, ProductName, Category, Brand, SpecSummary,
          SocketType, RamType, FormFactor, Wattage, LengthMM,
          UnitCost, SellingPrice, StockQty, MinStockLevel
        )
        OUTPUT INSERTED.ProductID
        VALUES (
          @SKU, @ProductName, @Category, @Brand, @SpecSummary,
          @SocketType, @RamType, @FormFactor, @Wattage, @LengthMM,
          @UnitCost, @SellingPrice, @StockQty, @MinStockLevel
        )
      `);

    const newProductId = insertRes.recordset[0].ProductID;

    if (Number(stockQty) > 0) {
      await pool
        .request()
        .input('ProductID', sql.Int, newProductId)
        .input('Qty', sql.Int, Number(stockQty))
        .input('Ref', sql.NVarChar(50), sku)
        .input('UserID', sql.Int, userId || null)
        .query(`
          INSERT INTO dbo.InventoryMovements (ProductID, MovementType, QuantityChange, ReferenceNumber, PerformedByUserID)
          VALUES (@ProductID, 'Initial Stock', @Qty, @Ref, @UserID)
        `);
    }

    await logAudit(pool, userId || null, userRole || 'Admin', 'ADD_PRODUCT', 'DimProduct', `Added ${sku} (${productName})`);
    res.status(201).json({ message: 'Product added', productId: newProductId });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/inventory/adjust', async (req: Request, res: Response) => {
  const { productId, quantityChange, reason, userId, userRole } = req.body;
  const delta = Number(quantityChange);
  try {
    const pool = await poolPromise;
    await pool
      .request()
      .input('ProductID', sql.Int, Number(productId))
      .input('Delta', sql.Int, delta)
      .query(`
        UPDATE dbo.DimProduct
        SET StockQty = CASE WHEN StockQty + @Delta < 0 THEN 0 ELSE StockQty + @Delta END
        WHERE ProductID = @ProductID
      `);

    await pool
      .request()
      .input('ProductID', sql.Int, Number(productId))
      .input('Delta', sql.Int, delta)
      .input('Ref', sql.NVarChar(50), reason || 'Manual Adjustment')
      .input('UserID', sql.Int, userId || null)
      .query(`
        INSERT INTO dbo.InventoryMovements (ProductID, MovementType, QuantityChange, ReferenceNumber, PerformedByUserID)
        VALUES (@ProductID, 'Stock Adjustment', @Delta, @Ref, @UserID)
      `);

    await logAudit(pool, userId || null, userRole || 'Admin', 'STOCK_ADJUST', 'DimProduct', `Adjusted ProductID ${productId} by ${delta}`);
    res.json({ message: 'Inventory adjusted' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/inventory/movements', async (_req: Request, res: Response) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query(`
      SELECT TOP 40
        m.MovementID,
        CONVERT(VARCHAR(16), m.CreatedAt, 120) AS MovementDate,
        p.SKU, p.ProductName, p.Category,
        m.MovementType, m.QuantityChange, m.ReferenceNumber,
        ISNULL(u.FullName, 'System / Customer') AS PerformedBy
      FROM dbo.InventoryMovements m
      INNER JOIN dbo.DimProduct p ON m.ProductID = p.ProductID
      LEFT JOIN dbo.Users u ON m.PerformedByUserID = u.UserID
      ORDER BY m.CreatedAt DESC, m.MovementID DESC
    `);
    res.json(result.recordset);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;