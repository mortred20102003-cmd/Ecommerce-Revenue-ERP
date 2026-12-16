export type Role = "SuperAdmin" | "Admin" | "Customer";

export interface UserSession {
  UserID: number;
  FullName: string;
  Email: string;
  Role: Role;
  CustomerID?: number | null;
}

export interface Product {
  ProductID: number;
  SKU: string;
  ProductName: string;
  Category: string;
  Brand: string;
  SpecSummary: string;
  SocketType?: string | null;
  RamType?: string | null;
  FormFactor?: string | null;
  Wattage: number;
  LengthMM?: number | null;
  UnitCost?: number;
  SellingPrice: number;
  StockQty: number;
  MinStockLevel: number;
}

export interface DashboardData {
  kpis: {
    TotalOrders: number;
    TotalUnitsSold: number;
    GrossRevenue: number;
    NetRevenue: number;
    NetProfit: number | null;
    ProductsInStock: number;
    LowStockCount: number;
    PendingOrders: number;
  };
  byCategory: { Category: string; UnitsSold: number; NetRevenue: number }[];
  byChannel: {
    ChannelName: string;
    PaymentMethod: string;
    Transactions: number;
    NetRevenue: number;
  }[];
  byDate: {
    FullDate: string;
    DayName: string;
    DailyRevenue: number;
    OrderCount: number;
  }[];
  recentTransactions: {
    RevenueID: number;
    OrderNumber: string;
    OrderStatus: string;
    PaymentStatus: string;
    PaymentGatewayRef: string | null;
    ShippingAddress: string | null;
    ContactPhone: string | null;
    FullDate: string;
    ProductID: number;
    ProductName: string;
    Category: string;
    CustomerID: number;
    CustomerName: string;
    ChannelName: string;
    PaymentMethod: string;
    QuantitySold: number;
    NetRevenue: number;
  }[];
}

export interface PaymentLedgerRow {
  PaymentID: number;
  OrderNumber: string;
  GatewayProvider: string;
  PaymentMethod: string;
  GatewayReference: string;
  Amount: number;
  PaymentStatus: string;
  PaidAt: string | null;
  CreatedAt: string;
}

export interface MovementRow {
  MovementID: number;
  MovementDate: string;
  SKU: string;
  ProductName: string;
  Category: string;
  MovementType: string;
  QuantityChange: number;
  ReferenceNumber: string;
  PerformedBy: string;
}

export interface SupplierRow {
  SupplierID: number;
  SupplierName: string;
  ContactPerson: string;
  Email: string;
  Phone: string;
  LeadTimeDays: number;
}

export interface PurchaseOrderRow {
  PurchaseOrderID: number;
  PONumber: string;
  SupplierName: string;
  Status: string;
  TotalCost: number;
  OrderDate: string;
  ReceivedDate: string | null;
  ItemsSummary: string;
}

export interface ManagedUser {
  UserID: number;
  FullName: string;
  Email: string;
  Role: Role;
  IsActive: boolean;
}

export interface AuditLogRow {
  AuditID: number;
  Timestamp: string;
  UserName: string;
  UserRole: string;
  ActionType: string;
  EntityName: string;
  Details: string;
}