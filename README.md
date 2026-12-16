# PCForge E-Commerce Revenue ERP (Star Schema & Custom PC Builder)

Full-stack E-Commerce & Enterprise Resource Planning (ERP) system built with **Next.js (TypeScript + Tailwind CSS)**, **Express TypeScript**, and **Microsoft SQL Server 2022 (Star Schema Data Warehouse)**.

## Architecture Overview
- **Database (`database/`):** Star Schema (`FactRevenue` joined with `DimProduct`, `DimCustomer`, `DimChannel`, `DimDate`), transactional stored procedures (`sp_RecordRevenueTransaction`, `sp_ReceivePurchaseOrder`, `sp_GetRevenueDashboard`), RBAC `Users`, `AuditLogs`, `InventoryMovements`, `PurchaseOrders`, and `Payments`.
- **Backend (`backend/src/`):** Modular Express REST API split into `config/` and feature routes (`auth`, `dashboard`, `inventory`, `procurement`, `orders`, `admin`).
- **Frontend (`frontend/src/`):** Role-based portals for **SuperAdmin (Owner)**, **Admin (Staff)**, and **Customer (Custom PC Builder + GCash/Maya/Card/Bank Transfer/COD Sandbox Checkout)**.

## Quick Start
1. **Start SQL Server (Docker):**
~~~bash
docker compose up -d
~~~
2. **Start Backend API (`http://localhost:5001`):**
~~~bash
cd backend && npm install && npm run dev
~~~
3. **Start Frontend (`http://localhost:3000`):**
~~~bash
cd frontend && npm install && npm run dev
~~~

## Role-Based Demo Credentials
| Role | Email | Password | Access Scope |
| :--- | :--- | :--- | :--- |
| **SuperAdmin (Owner)** | `owner@pcforge.ph` | `owner123` | Full financial KPIs, Net Profit, Unit Costs & Margins, Staff RBAC, Audit Logs |
| **Admin (Staff)** | `staff@pcforge.ph` | `staff123` | Order fulfillment, payment status verification, PO receiving, inventory adjustments (cost/profit masked) |
| **Customer** | `alvin@gamer.ph` | `cust123` | PC Builder compatibility checker, saved builds, cart & online payment gateway checkout |
