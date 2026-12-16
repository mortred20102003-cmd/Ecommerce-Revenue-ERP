USE ITD100_EcommerceRevenue;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Add Maya to DimChannel if not already present
IF NOT EXISTS (SELECT 1 FROM dbo.DimChannel WHERE PaymentMethod = 'Maya')
BEGIN
    INSERT INTO dbo.DimChannel (ChannelName, PaymentMethod)
    VALUES ('PC Builder Web Store', 'Maya');
END
GO

-- 2. Extend FactRevenue with Shipping Info & Decoupled PaymentStatus
ALTER TABLE dbo.FactRevenue
ADD PaymentStatus NVARCHAR(20) NOT NULL DEFAULT 'Paid',
    PaymentGatewayRef NVARCHAR(100) NULL,
    ShippingAddress NVARCHAR(300) NULL,
    ContactPhone NVARCHAR(50) NULL;
GO

-- Update OrderStatus check constraint to support 'Processing'
DECLARE @ConstraintName NVARCHAR(200);
SELECT @ConstraintName = Name
FROM sys.check_constraints
WHERE parent_object_id = OBJECT_ID('dbo.FactRevenue')
  AND definition LIKE '%OrderStatus%';

IF @ConstraintName IS NOT NULL
    EXEC('ALTER TABLE dbo.FactRevenue DROP CONSTRAINT ' + @ConstraintName);

ALTER TABLE dbo.FactRevenue
ADD CONSTRAINT CK_FactRevenue_OrderStatus
CHECK (OrderStatus IN ('Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'));

ALTER TABLE dbo.FactRevenue
ADD CONSTRAINT CK_FactRevenue_PaymentStatus
CHECK (PaymentStatus IN ('Pending', 'Paid', 'Failed', 'Refunded'));
GO

-- 3. Dedicated Payments Audit Table (Tracks Gateway Attempts, Sandboxes & Refunds)
CREATE TABLE dbo.Payments (
    PaymentID INT IDENTITY(1,1) PRIMARY KEY,
    OrderNumber NVARCHAR(50) NOT NULL,
    GatewayProvider NVARCHAR(50) NOT NULL, -- PayMongo Sandbox, Maya Business Sandbox, COD, Bank Transfer
    PaymentMethod NVARCHAR(50) NOT NULL,   -- GCash, Maya, Credit Card, Bank Transfer, COD
    GatewayReference NVARCHAR(100) UNIQUE NOT NULL,
    Amount DECIMAL(12, 2) NOT NULL,
    PaymentStatus NVARCHAR(20) NOT NULL CHECK (PaymentStatus IN ('Pending', 'Paid', 'Failed', 'Refunded')),
    PaidAt DATETIME2 NULL,
    CreatedAt DATETIME2 DEFAULT SYSDATETIME()
);
GO

-- Backfill Payment records for existing seeded orders
INSERT INTO dbo.Payments (OrderNumber, GatewayProvider, PaymentMethod, GatewayReference, Amount, PaymentStatus, PaidAt)
SELECT 
    f.OrderNumber,
    'Legacy Seed',
    ch.PaymentMethod,
    'TXN-INIT-' + f.OrderNumber,
    SUM(f.NetRevenue),
    'Paid',
    MIN(f.CreatedAt)
FROM dbo.FactRevenue f
INNER JOIN dbo.DimChannel ch ON f.ChannelID = ch.ChannelID
GROUP BY f.OrderNumber, ch.PaymentMethod;
GO

-- 4. Update sp_RecordRevenueTransaction to accept Shipping & PaymentStatus
CREATE OR ALTER PROCEDURE dbo.sp_RecordRevenueTransaction
    @OrderNumber NVARCHAR(50),
    @SaleDate DATE,
    @ProductID INT,
    @CustomerID INT,
    @ChannelID INT,
    @QuantitySold INT,
    @UnitPrice DECIMAL(12, 2),
    @DiscountAmount DECIMAL(12, 2) = 0.00,
    @TaxAmount DECIMAL(12, 2) = 0.00,
    @OrderStatus NVARCHAR(30) = 'Pending',
    @PaymentStatus NVARCHAR(20) = 'Pending',
    @PaymentGatewayRef NVARCHAR(100) = NULL,
    @ShippingAddress NVARCHAR(300) = NULL,
    @ContactPhone NVARCHAR(50) = NULL,
    @ProcessedByUserID INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRANSACTION;

    BEGIN TRY
        DECLARE @DateID INT = CAST(CONVERT(VARCHAR(8), @SaleDate, 112) AS INT);

        IF NOT EXISTS (SELECT 1 FROM dbo.DimDate WHERE DateID = @DateID)
        BEGIN
            INSERT INTO dbo.DimDate (DateID, FullDate, DayName, MonthNum, MonthName, QuarterNum, YearNum)
            VALUES (
                @DateID, @SaleDate, DATENAME(WEEKDAY, @SaleDate),
                MONTH(@SaleDate), DATENAME(MONTH, @SaleDate),
                DATEPART(QUARTER, @SaleDate), YEAR(@SaleDate)
            );
        END

        -- Verify stock availability before allocating
        DECLARE @AvailableStock INT;
        SELECT @AvailableStock = StockQty FROM dbo.DimProduct WHERE ProductID = @ProductID;

        IF @AvailableStock < @QuantitySold
        BEGIN
            RAISERROR('Insufficient component stock available for checkout.', 16, 1);
        END

        INSERT INTO dbo.FactRevenue (
            OrderNumber, DateID, ProductID, CustomerID, ChannelID, ProcessedByUserID,
            OrderStatus, PaymentStatus, PaymentGatewayRef, ShippingAddress, ContactPhone,
            QuantitySold, UnitPrice, DiscountAmount, TaxAmount
        )
        VALUES (
            @OrderNumber, @DateID, @ProductID, @CustomerID, @ChannelID, @ProcessedByUserID,
            @OrderStatus, @PaymentStatus, @PaymentGatewayRef, @ShippingAddress, @ContactPhone,
            @QuantitySold, @UnitPrice, @DiscountAmount, @TaxAmount
        );

        DECLARE @NewRevID INT = SCOPE_IDENTITY();

        -- Allocate/Deduct stock upon order creation (restored automatically if Payment Fails or Order Cancels)
        UPDATE dbo.DimProduct
        SET StockQty = StockQty - @QuantitySold
        WHERE ProductID = @ProductID;

        INSERT INTO dbo.InventoryMovements (ProductID, MovementType, QuantityChange, ReferenceNumber, PerformedByUserID)
        VALUES (@ProductID, 'Customer Sale', -@QuantitySold, @OrderNumber, @ProcessedByUserID);

        COMMIT TRANSACTION;
        SELECT @NewRevID AS NewRevenueID;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 5. Update sp_GetRevenueDashboard to return PaymentStatus, ShippingAddress & Revenue Recognition
CREATE OR ALTER PROCEDURE dbo.sp_GetRevenueDashboard
    @Role NVARCHAR(20) = 'SuperAdmin'
AS
BEGIN
    SET NOCOUNT ON;

    -- Result Set 1: KPIs (Only counts recognized revenue: Paid or non-cancelled COD)
    SELECT 
        COUNT(DISTINCT CASE WHEN f.OrderStatus <> 'Cancelled' AND f.PaymentStatus <> 'Failed' THEN f.OrderNumber END) AS TotalOrders,
        ISNULL(SUM(CASE WHEN f.OrderStatus <> 'Cancelled' AND f.PaymentStatus <> 'Failed' THEN f.QuantitySold ELSE 0 END), 0) AS TotalUnitsSold,
        ISNULL(SUM(CASE WHEN f.OrderStatus <> 'Cancelled' AND f.PaymentStatus = 'Paid' THEN f.GrossRevenue ELSE 0 END), 0) AS GrossRevenue,
        ISNULL(SUM(CASE WHEN f.OrderStatus <> 'Cancelled' AND f.PaymentStatus = 'Paid' THEN f.NetRevenue ELSE 0 END), 0) AS NetRevenue,
        CASE 
            WHEN @Role = 'SuperAdmin' THEN ISNULL(SUM(CASE WHEN f.OrderStatus <> 'Cancelled' AND f.PaymentStatus = 'Paid' THEN f.NetRevenue - (f.QuantitySold * p.UnitCost) ELSE 0 END), 0)
            ELSE NULL 
        END AS NetProfit,
        (SELECT ISNULL(SUM(StockQty), 0) FROM dbo.DimProduct) AS ProductsInStock,
        (SELECT COUNT(*) FROM dbo.DimProduct WHERE StockQty <= MinStockLevel) AS LowStockCount,
        (SELECT COUNT(DISTINCT OrderNumber) FROM dbo.FactRevenue WHERE OrderStatus = 'Pending') AS PendingOrders
    FROM dbo.FactRevenue f
    INNER JOIN dbo.DimProduct p ON f.ProductID = p.ProductID;

    -- Result Set 2: Revenue by PC Component Category
    SELECT 
        p.Category,
        SUM(f.QuantitySold) AS UnitsSold,
        SUM(f.NetRevenue) AS NetRevenue
    FROM dbo.FactRevenue f
    INNER JOIN dbo.DimProduct p ON f.ProductID = p.ProductID
    WHERE f.OrderStatus <> 'Cancelled' AND f.PaymentStatus <> 'Failed'
    GROUP BY p.Category
    ORDER BY NetRevenue DESC;

    -- Result Set 3: Revenue by Channel & Payment Method
    SELECT 
        c.ChannelName,
        c.PaymentMethod,
        COUNT(f.RevenueID) AS Transactions,
        SUM(f.NetRevenue) AS NetRevenue
    FROM dbo.FactRevenue f
    INNER JOIN dbo.DimChannel c ON f.ChannelID = c.ChannelID
    WHERE f.OrderStatus <> 'Cancelled' AND f.PaymentStatus <> 'Failed'
    GROUP BY c.ChannelName, c.PaymentMethod
    ORDER BY NetRevenue DESC;

    -- Result Set 4: Daily Revenue Trend
    SELECT 
        CONVERT(VARCHAR(10), d.FullDate, 23) AS FullDate,
        d.DayName,
        SUM(f.NetRevenue) AS DailyRevenue,
        COUNT(DISTINCT f.OrderNumber) AS OrderCount
    FROM dbo.FactRevenue f
    INNER JOIN dbo.DimDate d ON f.DateID = d.DateID
    WHERE f.OrderStatus <> 'Cancelled' AND f.PaymentStatus <> 'Failed'
    GROUP BY d.FullDate, d.DayName, d.DateID
    ORDER BY d.DateID ASC;

    -- Result Set 5: Sales Orders Ledger (Now includes PaymentStatus, GatewayRef & ShippingAddress)
    SELECT TOP 30
        f.RevenueID,
        f.OrderNumber,
        f.OrderStatus,
        f.PaymentStatus,
        f.PaymentGatewayRef,
        f.ShippingAddress,
        f.ContactPhone,
        CONVERT(VARCHAR(10), d.FullDate, 23) AS FullDate,
        p.ProductID,
        p.ProductName,
        p.Category,
        cu.CustomerID,
        cu.FullName AS CustomerName,
        ch.ChannelName,
        ch.PaymentMethod,
        f.QuantitySold,
        f.NetRevenue
    FROM dbo.FactRevenue f
    INNER JOIN dbo.DimDate d ON f.DateID = d.DateID
    INNER JOIN dbo.DimProduct p ON f.ProductID = p.ProductID
    INNER JOIN dbo.DimCustomer cu ON f.CustomerID = cu.CustomerID
    INNER JOIN dbo.DimChannel ch ON f.ChannelID = ch.ChannelID
    ORDER BY f.CreatedAt DESC, f.RevenueID DESC;
END;
GO