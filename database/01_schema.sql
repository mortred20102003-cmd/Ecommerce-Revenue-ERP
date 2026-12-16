CREATE DATABASE ITD100_EcommerceRevenue;
GO

USE ITD100_EcommerceRevenue;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Users & RBAC
CREATE TABLE dbo.Users (
    UserID INT IDENTITY(1,1) PRIMARY KEY,
    FullName NVARCHAR(200) NOT NULL,
    Email NVARCHAR(200) UNIQUE NOT NULL,
    PasswordHash NVARCHAR(255) NOT NULL,
    Role NVARCHAR(20) NOT NULL CHECK (Role IN ('SuperAdmin', 'Admin', 'Customer')),
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 DEFAULT SYSDATETIME()
);

-- 2. Suppliers (ERP Procurement)
CREATE TABLE dbo.Suppliers (
    SupplierID INT IDENTITY(1,1) PRIMARY KEY,
    SupplierName NVARCHAR(200) NOT NULL,
    ContactPerson NVARCHAR(150) NOT NULL,
    Email NVARCHAR(200) NOT NULL,
    Phone NVARCHAR(50) NOT NULL,
    LeadTimeDays INT NOT NULL DEFAULT 3
);

-- 3. Star Schema Dimension 1: Date
CREATE TABLE dbo.DimDate (
    DateID INT PRIMARY KEY,                 -- YYYYMMDD
    FullDate DATE NOT NULL,
    DayName NVARCHAR(15) NOT NULL,
    MonthNum INT NOT NULL,
    MonthName NVARCHAR(15) NOT NULL,
    QuarterNum INT NOT NULL,
    YearNum INT NOT NULL
);

-- 4. Star Schema Dimension 2: PC Products (with Hardware Compatibility Specs)
CREATE TABLE dbo.DimProduct (
    ProductID INT IDENTITY(1,1) PRIMARY KEY,
    SKU NVARCHAR(50) UNIQUE NOT NULL,
    ProductName NVARCHAR(200) NOT NULL,
    Category NVARCHAR(100) NOT NULL,        -- CPU, GPU, Motherboard, RAM, Storage, PSU, Case, Cooling
    Brand NVARCHAR(100) NOT NULL,
    SpecSummary NVARCHAR(250) NOT NULL,
    -- Hardware Compatibility Attributes
    SocketType NVARCHAR(30) NULL,           -- e.g., AM4, AM5, LGA1700
    RamType NVARCHAR(20) NULL,              -- e.g., DDR4, DDR5
    FormFactor NVARCHAR(30) NULL,           -- e.g., ATX, mATX
    Wattage INT NOT NULL DEFAULT 0,         -- Draw (+) for CPU/GPU, Capacity for PSU
    LengthMM INT NULL,                      -- GPU length (mm) or Case max GPU clearance (mm)
    -- ERP Inventory & Pricing
    UnitCost DECIMAL(12, 2) NOT NULL,       -- Owner-only visibility
    SellingPrice DECIMAL(12, 2) NOT NULL,
    StockQty INT NOT NULL DEFAULT 10,
    MinStockLevel INT NOT NULL DEFAULT 5
);

-- 5. Star Schema Dimension 3: Customer
CREATE TABLE dbo.DimCustomer (
    CustomerID INT IDENTITY(1,1) PRIMARY KEY,
    UserID INT NULL FOREIGN KEY REFERENCES dbo.Users(UserID),
    FullName NVARCHAR(200) NOT NULL,
    Email NVARCHAR(200) UNIQUE NOT NULL,
    Region NVARCHAR(100) NOT NULL,
    Segment NVARCHAR(50) NOT NULL
);

-- 6. Star Schema Dimension 4: Sales Channel
CREATE TABLE dbo.DimChannel (
    ChannelID INT IDENTITY(1,1) PRIMARY KEY,
    ChannelName NVARCHAR(100) NOT NULL,
    PaymentMethod NVARCHAR(50) NOT NULL
);

-- 7. Central Star Schema Fact Table: Revenue
CREATE TABLE dbo.FactRevenue (
    RevenueID INT IDENTITY(1,1) PRIMARY KEY,
    OrderNumber NVARCHAR(50) NOT NULL,
    DateID INT NOT NULL FOREIGN KEY REFERENCES dbo.DimDate(DateID),
    ProductID INT NOT NULL FOREIGN KEY REFERENCES dbo.DimProduct(ProductID),
    CustomerID INT NOT NULL FOREIGN KEY REFERENCES dbo.DimCustomer(CustomerID),
    ChannelID INT NOT NULL FOREIGN KEY REFERENCES dbo.DimChannel(ChannelID),
    ProcessedByUserID INT NULL FOREIGN KEY REFERENCES dbo.Users(UserID),
    OrderStatus NVARCHAR(30) NOT NULL DEFAULT 'Confirmed', -- Pending, Confirmed, Shipped, Delivered, Cancelled
    QuantitySold INT NOT NULL,
    UnitPrice DECIMAL(12, 2) NOT NULL,
    DiscountAmount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    TaxAmount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    GrossRevenue AS (QuantitySold * UnitPrice) PERSISTED,
    NetRevenue AS ((QuantitySold * UnitPrice) - DiscountAmount + TaxAmount) PERSISTED,
    CreatedAt DATETIME2 DEFAULT SYSDATETIME()
);

-- 8. ERP Purchase Orders (Supplier Restocking)
CREATE TABLE dbo.PurchaseOrders (
    PurchaseOrderID INT IDENTITY(1,1) PRIMARY KEY,
    PONumber NVARCHAR(50) UNIQUE NOT NULL,
    SupplierID INT NOT NULL FOREIGN KEY REFERENCES dbo.Suppliers(SupplierID),
    Status NVARCHAR(30) NOT NULL DEFAULT 'Ordered', -- Ordered, Received, Cancelled
    TotalCost DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    CreatedByUserID INT NULL FOREIGN KEY REFERENCES dbo.Users(UserID),
    CreatedAt DATETIME2 DEFAULT SYSDATETIME(),
    ReceivedAt DATETIME2 NULL
);

CREATE TABLE dbo.PurchaseOrderItems (
    POItemID INT IDENTITY(1,1) PRIMARY KEY,
    PurchaseOrderID INT NOT NULL FOREIGN KEY REFERENCES dbo.PurchaseOrders(PurchaseOrderID),
    ProductID INT NOT NULL FOREIGN KEY REFERENCES dbo.DimProduct(ProductID),
    QuantityOrdered INT NOT NULL,
    UnitCost DECIMAL(12, 2) NOT NULL
);

-- 9. ERP Inventory Movement Ledger (Full Stock Audit Trail)
CREATE TABLE dbo.InventoryMovements (
    MovementID INT IDENTITY(1,1) PRIMARY KEY,
    ProductID INT NOT NULL FOREIGN KEY REFERENCES dbo.DimProduct(ProductID),
    MovementType NVARCHAR(50) NOT NULL,     -- Stock Received, Customer Sale, Stock Adjustment, Order Cancelled
    QuantityChange INT NOT NULL,            -- Positive (+10) or Negative (-2)
    ReferenceNumber NVARCHAR(50) NOT NULL,  -- OrderNumber or PONumber
    PerformedByUserID INT NULL FOREIGN KEY REFERENCES dbo.Users(UserID),
    CreatedAt DATETIME2 DEFAULT SYSDATETIME()
);

-- 10. Saved Customer PC Builds
CREATE TABLE dbo.SavedPCBuilds (
    BuildID INT IDENTITY(1,1) PRIMARY KEY,
    CustomerID INT NOT NULL FOREIGN KEY REFERENCES dbo.DimCustomer(CustomerID),
    BuildName NVARCHAR(150) NOT NULL,
    ComponentIDsJson NVARCHAR(MAX) NOT NULL,
    EstimatedWattage INT NOT NULL,
    TotalPrice DECIMAL(12, 2) NOT NULL,
    CreatedAt DATETIME2 DEFAULT SYSDATETIME()
);

-- 11. System Audit Logs (Owner Governance)
CREATE TABLE dbo.AuditLogs (
    AuditID INT IDENTITY(1,1) PRIMARY KEY,
    UserID INT NULL FOREIGN KEY REFERENCES dbo.Users(UserID),
    UserRole NVARCHAR(30) NOT NULL,
    ActionType NVARCHAR(100) NOT NULL,
    EntityName NVARCHAR(100) NOT NULL,
    Details NVARCHAR(500) NOT NULL,
    CreatedAt DATETIME2 DEFAULT SYSDATETIME()
);
GO