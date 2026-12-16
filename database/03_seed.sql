USE ITD100_EcommerceRevenue;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Seed Users
INSERT INTO dbo.Users (FullName, Email, PasswordHash, Role, IsActive) VALUES
('Mai Kie (Owner)', 'owner@pcforge.ph', 'owner123', 'SuperAdmin', 1),
('Rico Santos (Staff)', 'staff@pcforge.ph', 'staff123', 'Admin', 1),
('Alvin Reyes', 'alvin@gamer.ph', 'cust123', 'Customer', 1),
('Clarissa Tan', 'clarissa@studio.ph', 'cust123', 'Customer', 1);

-- 2. Seed Suppliers
INSERT INTO dbo.Suppliers (SupplierName, ContactPerson, Email, Phone, LeadTimeDays) VALUES
('TechDistro Philippines Inc.', 'Marco Mendoza', 'sales@techdistro.ph', '+63 917 555 0101', 2),
('Apex Silicon Wholesale', 'Hannah Lim', 'orders@apexsilicon.ph', '+63 918 555 0202', 4),
('Pacific Rig Components', 'Devon Cruz', 'supply@pacificrig.ph', '+63 919 555 0303', 3);

-- 3. Seed PC Components with Socket, RAM, FormFactor, Wattage & Clearance Specs
INSERT INTO dbo.DimProduct (SKU, ProductName, Category, Brand, SpecSummary, SocketType, RamType, FormFactor, Wattage, LengthMM, UnitCost, SellingPrice, StockQty, MinStockLevel) VALUES
-- CPUs
('CPU-R5-5600', 'AMD Ryzen 5 5600', 'CPU', 'AMD', '6-Core / 12-Thread, AM4, 65W TDP', 'AM4', 'DDR4', NULL, 65, NULL, 5000.00, 6500.00, 14, 5),
('CPU-R7-7800X3D', 'AMD Ryzen 7 7800X3D', 'CPU', 'AMD', '8-Core / 16-Thread, AM5, 120W TDP', 'AM5', 'DDR5', NULL, 120, NULL, 18500.00, 23900.00, 4, 5),
('CPU-I5-14400F', 'Intel Core i5-14400F', 'CPU', 'Intel', '10-Core (6P+4E), LGA1700, 65W TDP', 'LGA1700', 'DDR5', NULL, 65, NULL, 10200.00, 13400.00, 9, 5),
-- Motherboards
('MOBO-B550M', 'MSI B550M PRO-VDH WiFi', 'Motherboard', 'MSI', 'AM4 Socket, mATX, 4x DDR4 Slots', 'AM4', 'DDR4', 'mATX', 35, NULL, 4400.00, 5950.00, 12, 5),
('MOBO-B760', 'ASUS PRIME B760-PLUS', 'Motherboard', 'ASUS', 'LGA1700 Socket, ATX, 4x DDR5 Slots', 'LGA1700', 'DDR5', 'ATX', 45, NULL, 6800.00, 8900.00, 8, 5),
('MOBO-B650', 'MSI MAG B650 Tomahawk WiFi', 'Motherboard', 'MSI', 'AM5 Socket, ATX, 4x DDR5 Slots', 'AM5', 'DDR5', 'ATX', 45, NULL, 9800.00, 12900.00, 3, 5),
-- GPUs
('GPU-RTX4060', 'NVIDIA RTX 4060 8GB OC', 'GPU', 'Gigabyte', '8GB GDDR6, 115W TGP, 240mm Dual-Fan', NULL, NULL, NULL, 115, 240, 17000.00, 20000.00, 11, 5),
('GPU-RTX4070S', 'NVIDIA RTX 4070 Super 12GB', 'GPU', 'ASUS TUF', '12GB GDDR6X, 220W TGP, 301mm Triple-Fan', NULL, NULL, NULL, 220, 301, 31000.00, 38900.00, 4, 5),
-- RAM
('RAM-16DDR4', 'Kingston Fury Beast 16GB (2x8GB)', 'RAM', 'Kingston', 'DDR4-3200MHz CL16', NULL, 'DDR4', NULL, 10, NULL, 1500.00, 2000.00, 20, 6),
('RAM-32DDR5', 'Corsair Vengeance 32GB (2x16GB)', 'RAM', 'Corsair', 'DDR5-6000MHz CL30', NULL, 'DDR5', NULL, 15, NULL, 5200.00, 7200.00, 15, 5),
-- Storage
('SSD-1TB-NVME', 'WD Black SN770 1TB NVMe', 'Storage', 'Western Digital', 'PCIe Gen4 M.2 2280, 5,150 MB/s', NULL, NULL, NULL, 8, NULL, 3200.00, 4450.00, 18, 5),
-- Power Supplies
('PSU-650W', 'Cooler Master MWE 650W Bronze', 'PSU', 'Cooler Master', '650W 80+ Bronze Non-Modular', NULL, NULL, NULL, 650, NULL, 2600.00, 3550.00, 15, 5),
('PSU-850W', 'Seasonic Focus GX-850 850W', 'PSU', 'Seasonic', '850W 80+ Gold Full Modular ATX 3.0', NULL, NULL, NULL, 850, NULL, 5800.00, 7800.00, 9, 4),
-- Cases
('CASE-MATX', 'Tecware Forge M2 mATX Case', 'Case', 'Tecware', 'Micro-ATX Mesh Airflow, Max GPU 280mm', NULL, NULL, 'mATX', 0, 280, 1750.00, 2450.00, 10, 4),
('CASE-ATX', 'NZXT H6 Flow ATX Mid-Tower', 'Case', 'NZXT', 'ATX / mATX Panoramic Glass, Max GPU 365mm', NULL, NULL, 'ATX', 0, 365, 4600.00, 6450.00, 7, 4),
-- Cooling
('COOL-AIR', 'DeepCool AK400 Air Cooler', 'Cooling', 'DeepCool', '120mm Single Tower, AM4/AM5/LGA1700', NULL, NULL, NULL, 15, NULL, 1100.00, 1650.00, 16, 5);

-- 4. Seed Customers
INSERT INTO dbo.DimCustomer (UserID, FullName, Email, Region, Segment) VALUES
(3, 'Alvin Reyes', 'alvin@gamer.ph', 'BARMM', 'Gamer'),
(4, 'Clarissa Tan', 'clarissa@studio.ph', 'NCR', 'Workstation'),
(NULL, 'Zamboanga Esports Cafe', 'procurement@zamboesports.ph', 'Region IX', 'Bulk');

-- 5. Seed Sales Channels
INSERT INTO dbo.DimChannel (ChannelName, PaymentMethod) VALUES
('PC Builder Web Store', 'GCash'),
('PC Builder Web Store', 'Credit Card'),
('Walk-in / Showroom POS', 'Bank Transfer'),
('Mobile App', 'COD');

-- 6. Seed Sales Transactions (creates DimDate + FactRevenue + InventoryMovements)
EXEC dbo.sp_RecordRevenueTransaction 'ORD-2026-101', '2026-12-10', 1, 1, 1, 2, 6500.00, 0.00, 1560.00, 'Delivered', 2;
EXEC dbo.sp_RecordRevenueTransaction 'ORD-2026-102', '2026-12-12', 7, 2, 2, 1, 20000.00, 500.00, 2340.00, 'Shipped', 2;
EXEC dbo.sp_RecordRevenueTransaction 'ORD-2026-103', '2026-12-14', 2, 3, 3, 2, 23900.00, 1000.00, 5616.00, 'Confirmed', 1;
EXEC dbo.sp_RecordRevenueTransaction 'ORD-2026-104', '2026-12-16', 9, 1, 1, 3, 2000.00, 0.00, 720.00, 'Pending', NULL;

-- 7. Seed an Open Purchase Order (Ready to Receive in Demo)
INSERT INTO dbo.PurchaseOrders (PONumber, SupplierID, Status, TotalCost, CreatedByUserID)
VALUES ('PO-2026-001', 1, 'Ordered', 92500.00, 1);

INSERT INTO dbo.PurchaseOrderItems (PurchaseOrderID, ProductID, QuantityOrdered, UnitCost)
VALUES (1, 2, 5, 18500.00); -- 5x Ryzen 7 7800X3D (currently low stock: 4 units)

-- 8. Seed Initial Audit Log
INSERT INTO dbo.AuditLogs (UserID, UserRole, ActionType, EntityName, Details)
VALUES (1, 'SuperAdmin', 'SYSTEM_INIT', 'Database', 'Initialized PCForge ERP Warehouse & Star Schema.');
GO