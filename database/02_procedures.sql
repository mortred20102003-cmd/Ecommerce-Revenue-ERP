USE ITD100_EcommerceRevenue;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Role-Aware Executive & Operational Dashboard
CREATE OR ALTER PROCEDURE dbo.sp_GetRevenueDashboard
    @Role NVARCHAR(20) = 'SuperAdmin'
AS
BEGIN
    SET NOCOUNT ON;

    -- Result Set 1: KPIs (Masks NetProfit unless SuperAdmin)
    SELECT 
        COUNT(DISTINCT CASE WHEN f.OrderStatus <> 'Cancelled' THEN f.OrderNumber END) AS TotalOrders,
        ISNULL(SUM(CASE WHEN f.OrderStatus <> 'Cancelled' THEN f.QuantitySold ELSE 0 END), 0) AS TotalUnitsSold,
        ISNULL(SUM(CASE WHEN f.OrderStatus <> 'Cancelled' THEN f.GrossRevenue ELSE 0 END), 0) AS GrossRevenue,
        ISNULL(SUM(CASE WHEN f.OrderStatus <> 'Cancelled' THEN f.NetRevenue ELSE 0 END), 0) AS NetRevenue,
        CASE 
            WHEN @Role = 'SuperAdmin' THEN ISNULL(SUM(CASE WHEN f.OrderStatus <> 'Cancelled' THEN f.NetRevenue - (f.QuantitySold * p.UnitCost) ELSE 0 END), 0)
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
    WHERE f.OrderStatus <> 'Cancelled'
    GROUP BY p.Category
    ORDER BY NetRevenue DESC;

    -- Result Set 3: Revenue by Channel
    SELECT 
        c.ChannelName,
        c.PaymentMethod,
        COUNT(f.RevenueID) AS Transactions,
        SUM(f.NetRevenue) AS NetRevenue
    FROM dbo.FactRevenue f
    INNER JOIN dbo.DimChannel c ON f.ChannelID = c.ChannelID
    WHERE f.OrderStatus <> 'Cancelled'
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
    WHERE f.OrderStatus <> 'Cancelled'
    GROUP BY d.FullDate, d.DayName, d.DateID
    ORDER BY d.DateID ASC;

    -- Result Set 5: Sales Orders Ledger
    SELECT TOP 30
        f.RevenueID,
        f.OrderNumber,
        f.OrderStatus,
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

-- 2. Record Sale + Upsert DimDate + Decrement Stock + Log InventoryMovement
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
    @OrderStatus NVARCHAR(30) = 'Confirmed',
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

        INSERT INTO dbo.FactRevenue (
            OrderNumber, DateID, ProductID, CustomerID, ChannelID, ProcessedByUserID,
            OrderStatus, QuantitySold, UnitPrice, DiscountAmount, TaxAmount
        )
        VALUES (
            @OrderNumber, @DateID, @ProductID, @CustomerID, @ChannelID, @ProcessedByUserID,
            @OrderStatus, @QuantitySold, @UnitPrice, @DiscountAmount, @TaxAmount
        );

        DECLARE @NewRevID INT = SCOPE_IDENTITY();

        UPDATE dbo.DimProduct
        SET StockQty = CASE WHEN StockQty >= @QuantitySold THEN StockQty - @QuantitySold ELSE 0 END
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

-- 3. Receive Purchase Order (Auto-increments Stock & Logs Movement)
CREATE OR ALTER PROCEDURE dbo.sp_ReceivePurchaseOrder
    @PurchaseOrderID INT,
    @ReceivedByUserID INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRANSACTION;

    BEGIN TRY
        DECLARE @PONumber NVARCHAR(50);
        SELECT @PONumber = PONumber FROM dbo.PurchaseOrders WHERE PurchaseOrderID = @PurchaseOrderID AND Status = 'Ordered';

        IF @PONumber IS NULL
        BEGIN
            RAISERROR('Purchase Order not found or already received.', 16, 1);
        END

        UPDATE dbo.PurchaseOrders
        SET Status = 'Received', ReceivedAt = SYSDATETIME()
        WHERE PurchaseOrderID = @PurchaseOrderID;

        -- Update stock for all items in the PO
        UPDATE p
        SET p.StockQty = p.StockQty + poi.QuantityOrdered
        FROM dbo.DimProduct p
        INNER JOIN dbo.PurchaseOrderItems poi ON p.ProductID = poi.ProductID
        WHERE poi.PurchaseOrderID = @PurchaseOrderID;

        -- Record inventory movements
        INSERT INTO dbo.InventoryMovements (ProductID, MovementType, QuantityChange, ReferenceNumber, PerformedByUserID)
        SELECT poi.ProductID, 'Stock Received', poi.QuantityOrdered, @PONumber, @ReceivedByUserID
        FROM dbo.PurchaseOrderItems poi
        WHERE poi.PurchaseOrderID = @PurchaseOrderID;

        INSERT INTO dbo.AuditLogs (UserID, UserRole, ActionType, EntityName, Details)
        VALUES (@ReceivedByUserID, 'Staff/Owner', 'RECEIVE_PO', 'PurchaseOrders', 'Received PO ' + @PONumber + ' and updated inventory.');

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO