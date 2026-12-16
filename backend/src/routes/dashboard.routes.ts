import { Router, Request, Response } from 'express';
import { poolPromise, sql } from '../config/db';

const router = Router();

router.get('/dashboard', async (req: Request, res: Response) => {
  const role = req.query.role === 'SuperAdmin' ? 'SuperAdmin' : 'Admin';
  try {
    const pool = await poolPromise;
    const result = await pool
      .request()
      .input('Role', sql.NVarChar(20), role)
      .execute('dbo.sp_GetRevenueDashboard');

    const sets = result.recordsets as sql.IRecordSet<any>[];
    res.json({
      kpis: sets[0]?.[0] ?? {
        TotalOrders: 0,
        TotalUnitsSold: 0,
        GrossRevenue: 0,
        NetRevenue: 0,
        NetProfit: null,
        ProductsInStock: 0,
        LowStockCount: 0,
        PendingOrders: 0,
      },
      byCategory: sets[1] ?? [],
      byChannel: sets[2] ?? [],
      byDate: sets[3] ?? [],
      recentTransactions: sets[4] ?? [],
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/dimensions', async (_req: Request, res: Response) => {
  try {
    const pool = await poolPromise;
    const [customers, channels] = await Promise.all([
      pool.request().query('SELECT CustomerID, FullName, Email, Region, Segment FROM dbo.DimCustomer'),
      pool.request().query('SELECT ChannelID, ChannelName, PaymentMethod FROM dbo.DimChannel'),
    ]);
    res.json({
      customers: customers.recordset,
      channels: channels.recordset,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;