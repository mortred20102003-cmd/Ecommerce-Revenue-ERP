import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config();

const dbConfig: sql.config = {
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || 'ErpStrong@Password123',
  server: process.env.DB_HOST || '127.0.0.1',
  database: process.env.DB_NAME || 'ITD100_EcommerceRevenue',
  port: Number(process.env.DB_PORT) || 1434,
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

export const poolPromise = new sql.ConnectionPool(dbConfig)
  .connect()
  .then((pool) => {
    console.log('Connected to PCForge ERP MSSQL on port 1434');
    return pool;
  });

export async function logAudit(
  pool: sql.ConnectionPool,
  userId: number | null,
  userRole: string,
  actionType: string,
  entityName: string,
  details: string
) {
  await pool
    .request()
    .input('UserID', sql.Int, userId)
    .input('UserRole', sql.NVarChar(30), userRole)
    .input('ActionType', sql.NVarChar(100), actionType)
    .input('EntityName', sql.NVarChar(100), entityName)
    .input('Details', sql.NVarChar(500), details)
    .query(`
      INSERT INTO dbo.AuditLogs (UserID, UserRole, ActionType, EntityName, Details)
      VALUES (@UserID, @UserRole, @ActionType, @EntityName, @Details)
    `);
}

export { sql };