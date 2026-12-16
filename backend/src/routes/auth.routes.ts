import { Router, Request, Response } from 'express';
import { poolPromise, logAudit, sql } from '../config/db';

const router = Router();

router.post('/login', async (req: Request, res: Response) => {
  const { email, password } = req.body;
  try {
    const pool = await poolPromise;
    const result = await pool
      .request()
      .input('Email', sql.NVarChar(200), email)
      .input('PasswordHash', sql.NVarChar(255), password)
      .query(`
        SELECT u.UserID, u.FullName, u.Email, u.Role, u.IsActive, c.CustomerID
        FROM dbo.Users u
        LEFT JOIN dbo.DimCustomer c ON c.UserID = u.UserID
        WHERE u.Email = @Email AND u.PasswordHash = @PasswordHash
      `);

    const user = result.recordset[0];
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!user.IsActive) {
      res.status(403).json({ error: 'Account suspended. Contact SuperAdmin.' });
      return;
    }

    await logAudit(pool, user.UserID, user.Role, 'LOGIN', 'Users', `${user.Email} signed in.`);
    res.json({ user });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/register', async (req: Request, res: Response) => {
  const { fullName, email, password, region, segment } = req.body;
  try {
    const pool = await poolPromise;
    const userRes = await pool
      .request()
      .input('FullName', sql.NVarChar(200), fullName)
      .input('Email', sql.NVarChar(200), email)
      .input('PasswordHash', sql.NVarChar(255), password)
      .query(`
        INSERT INTO dbo.Users (FullName, Email, PasswordHash, Role, IsActive)
        OUTPUT INSERTED.UserID
        VALUES (@FullName, @Email, @PasswordHash, 'Customer', 1)
      `);

    const newUserId = userRes.recordset[0].UserID;

    const custRes = await pool
      .request()
      .input('UserID', sql.Int, newUserId)
      .input('FullName', sql.NVarChar(200), fullName)
      .input('Email', sql.NVarChar(200), email)
      .input('Region', sql.NVarChar(100), region || 'NCR')
      .input('Segment', sql.NVarChar(50), segment || 'Gamer')
      .query(`
        INSERT INTO dbo.DimCustomer (UserID, FullName, Email, Region, Segment)
        OUTPUT INSERTED.CustomerID
        VALUES (@UserID, @FullName, @Email, @Region, @Segment)
      `);

    await logAudit(pool, newUserId, 'Customer', 'REGISTER', 'Users', `New customer registered: ${email}`);

    res.status(201).json({
      user: {
        UserID: newUserId,
        FullName: fullName,
        Email: email,
        Role: 'Customer',
        CustomerID: custRes.recordset[0].CustomerID,
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;