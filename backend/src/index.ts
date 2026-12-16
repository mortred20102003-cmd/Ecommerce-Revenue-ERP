import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes';
import dashboardRoutes from './routes/dashboard.routes';
import inventoryRoutes from './routes/inventory.routes';
import procurementRoutes from './routes/procurement.routes';
import orderRoutes from './routes/orders.routes';
import adminRoutes from './routes/admin.routes';

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api', dashboardRoutes);
app.use('/api', inventoryRoutes);
app.use('/api', procurementRoutes);
app.use('/api', orderRoutes);
app.use('/api', adminRoutes);

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => console.log(`PCForge ERP Backend listening on http://localhost:${PORT}`));