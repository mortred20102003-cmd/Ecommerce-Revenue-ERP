import { Router, Request, Response } from 'express';
import { poolPromise, logAudit, sql } from '../config/db';

const router = Router();

router.get('/builds/:customerId', async (req: Request, res: Response) => {
  try {
    const pool = await poolPromise;
    const result = await pool
      .request()
      .input('CustomerID', sql.Int, Number(req.params.customerId))
      .query('SELECT * FROM dbo.SavedPCBuilds WHERE CustomerID = @CustomerID ORDER BY CreatedAt DESC');
    res.json(result.recordset);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/builds', async (req: Request, res: Response) => {
  const { customerId, buildName, componentIds, estimatedWattage, totalPrice } = req.body;
  try {
    const pool = await poolPromise;
    await pool
      .request()
      .input('CustomerID', sql.Int, Number(customerId))
      .input('BuildName', sql.NVarChar(150), buildName)
      .input('ComponentIDsJson', sql.NVarChar(sql.MAX), JSON.stringify(componentIds))
      .input('EstimatedWattage', sql.Int, Number(estimatedWattage))
      .input('TotalPrice', sql.Decimal(12, 2), Number(totalPrice))
      .query(`
        INSERT INTO dbo.SavedPCBuilds (CustomerID, BuildName, ComponentIDsJson, EstimatedWattage, TotalPrice)
        VALUES (@CustomerID, @BuildName, @ComponentIDsJson, @EstimatedWattage, @TotalPrice)
      `);
    res.status(201).json({ message: 'PC Build saved' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/users', async (_req: Request, res: Response) => {
  try {
    const pool = await poolPromise;
    const result = await pool
      .request()
      .query('SELECT UserID, FullName, Email, Role, IsActive, CreatedAt FROM dbo.Users ORDER BY Role DESC, FullName');
    res.json(result.recordset);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/users', async (req: Request, res: Response) => {
  const { fullName, email, password, role, adminUserId } = req.body;
  try {
    const pool = await poolPromise;
    await pool
      .request()
      .input('FullName', sql.NVarChar(200), fullName)
      .input('Email', sql.NVarChar(200), email)
      .input('PasswordHash', sql.NVarChar(255), password || 'staff123')
      .input('Role', sql.NVarChar(20), role || 'Admin')
      .query('INSERT INTO dbo.Users (FullName, Email, PasswordHash, Role, IsActive) VALUES (@FullName, @Email, @PasswordHash, @Role, 1)');

    await logAudit(pool, adminUserId || null, 'SuperAdmin', 'CREATE_USER', 'Users', `Created ${role} account for ${email}`);
    res.status(201).json({ message: 'User created' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/users/:id/toggle', async (req: Request, res: Response) => {
  const targetUserId = Number(req.params.id);
  const { adminUserId } = req.body;
  try {
    const pool = await poolPromise;
    await pool
      .request()
      .input('UserID', sql.Int, targetUserId)
      .query('UPDATE dbo.Users SET IsActive = CASE WHEN IsActive = 1 THEN 0 ELSE 1 END WHERE UserID = @UserID');

    await logAudit(pool, adminUserId || null, 'SuperAdmin', 'TOGGLE_USER', 'Users', `Toggled active status for UserID ${targetUserId}`);
    res.json({ message: 'User status updated' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/audit-logs', async (_req: Request, res: Response) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query(`
      SELECT TOP 50
        a.AuditID,
        CONVERT(VARCHAR(16), a.CreatedAt, 120) AS Timestamp,
        ISNULL(u.FullName, 'System / Guest') AS UserName,
        a.UserRole, a.ActionType, a.EntityName, a.Details
      FROM dbo.AuditLogs a
      LEFT JOIN dbo.Users u ON a.UserID = u.UserID
      ORDER BY a.CreatedAt DESC, a.AuditID DESC
    `);
    res.json(result.recordset);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;