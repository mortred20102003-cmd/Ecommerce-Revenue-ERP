"use client";

import React, { useEffect, useState } from "react";
import {
  AuditLogRow,
  DashboardData,
  ManagedUser,
  MovementRow,
  PaymentLedgerRow,
  Product,
  PurchaseOrderRow,
  Role,
  SupplierRow,
  UserSession,
} from "@/types/erp";
import { API_BASE, formatPHP, paymentBadgeClass } from "@/lib/formatters";

interface BackofficeERPPortalProps {
  user: UserSession;
  onLogout: () => void;
}

export default function BackofficeERPPortal({ user, onLogout }: BackofficeERPPortalProps) {
  const isOwner = user.Role === "SuperAdmin";
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [section, setSection] = useState<
    | "dashboard"
    | "inventory"
    | "sales"
    | "payments"
    | "purchase_orders"
    | "suppliers"
    | "staff"
    | "reports"
    | "audit"
  >("dashboard");

  const [data, setData] = useState<DashboardData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [payments, setPayments] = useState<PaymentLedgerRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderRow[]>([]);
  const [usersList, setUsersList] = useState<ManagedUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [dims, setDims] = useState<{
    customers: { CustomerID: number; FullName: string; Email: string; Region: string; Segment: string }[];
    channels: { ChannelID: number; ChannelName: string; PaymentMethod: string }[];
  } | null>(null);

  const [newProd, setNewProd] = useState({
    sku: "",
    productName: "",
    category: "CPU",
    brand: "",
    specSummary: "",
    socketType: "AM5",
    ramType: "DDR5",
    formFactor: "",
    wattage: 65,
    lengthMM: "",
    unitCost: 10000,
    sellingPrice: 13500,
    stockQty: 10,
    minStockLevel: 5,
  });

  const [adjustForm, setAdjustForm] = useState({
    productId: 1,
    quantityChange: 5,
    reason: "Physical Count Adjustment",
  });

  const [poForm, setPoForm] = useState({
    supplierId: 1,
    productId: 2,
    quantityOrdered: 10,
    unitCost: 18500,
  });

  const [supplierForm, setSupplierForm] = useState({
    supplierName: "",
    contactPerson: "",
    email: "",
    phone: "",
    leadTimeDays: 3,
  });

  const [posSaleForm, setPosSaleForm] = useState({
    orderNumber: `POS-${Math.floor(300 + Math.random() * 699)}`,
    saleDate: "2026-12-16",
    productId: 1,
    customerId: 1,
    channelId: 3,
    quantitySold: 1,
    unitPrice: 6500,
    discountAmount: 0,
    taxAmount: 780,
  });

  const [staffForm, setStaffForm] = useState({
    fullName: "",
    email: "",
    password: "staff123",
    role: "Admin" as Role,
  });

  const refreshAll = async () => {
    const [dashRes, prodRes, payRes, movRes, supRes, poRes, dimRes] = await Promise.all([
      fetch(`${API_BASE}/dashboard?role=${user.Role}`),
      fetch(`${API_BASE}/products?role=${user.Role}`),
      fetch(`${API_BASE}/payments`),
      fetch(`${API_BASE}/inventory/movements`),
      fetch(`${API_BASE}/suppliers`),
      fetch(`${API_BASE}/purchase-orders`),
      fetch(`${API_BASE}/dimensions`),
    ]);

    setData(await dashRes.json());
    setProducts(await prodRes.json());
    setPayments(await payRes.json());
    setMovements(await movRes.json());
    setSuppliers(await supRes.json());
    setPurchaseOrders(await poRes.json());
    setDims(await dimRes.json());

    if (isOwner) {
      const [uRes, aRes] = await Promise.all([
        fetch(`${API_BASE}/users`),
        fetch(`${API_BASE}/audit-logs`),
      ]);
      setUsersList(await uRes.json());
      setAuditLogs(await aRes.json());
    }
  };

  useEffect(() => {
    refreshAll();
  }, [user.Role]);

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: "📊", ownerOnly: false },
    { id: "sales", label: "Sales Orders & Fulfillment", icon: "🛒", ownerOnly: false },
    { id: "payments", label: "Online Payments Ledger", icon: "💳", ownerOnly: false },
    { id: "inventory", label: "Inventory & Movements", icon: "📦", ownerOnly: false },
    { id: "purchase_orders", label: "Purchase Orders", icon: "🚚", ownerOnly: false },
    { id: "suppliers", label: "Suppliers", icon: "🏭", ownerOnly: false },
    { id: "staff", label: "Staff Management", icon: "👥", ownerOnly: true },
    { id: "reports", label: "Financial & Margin Reports", icon: "💰", ownerOnly: true },
    { id: "audit", label: "Audit Logs", icon: "📋", ownerOnly: true },
  ].filter((item) => !item.ownerOnly || isOwner);

  const lowStockProducts = products.filter((p) => p.StockQty <= p.MinStockLevel);

  if (!data) {
    return (
      <div className="min-h-screen bg-[#020617] text-slate-200 flex items-center justify-center">
        Loading {user.Role} Workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#020617] text-[#F8FAFC] flex flex-col lg:flex-row">
      {sidebarOpen && (
        <aside className="w-full lg:w-68 bg-[#0F172A] border-b lg:border-b-0 lg:border-r border-slate-800 p-5 flex flex-col justify-between shrink-0">
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div
                  className={`h-10 w-10 rounded-xl flex items-center justify-center font-black text-sm border ${
                    isOwner
                      ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                      : "bg-sky-500/15 border-sky-500/40 text-sky-300"
                  }`}
                >
                  PC
                </div>
                <div>
                  <p className="font-bold text-sm">PCForge ERP</p>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                      isOwner ? "bg-amber-500/20 text-amber-300" : "bg-sky-500/20 text-sky-300"
                    }`}
                  >
                    {isOwner ? "SuperAdmin (Owner)" : "Admin (Staff)"}
                  </span>
                </div>
              </div>

              <button
                onClick={() => setSidebarOpen(false)}
                title="Hide Sidebar"
                className="text-slate-400 hover:text-slate-100 bg-[#1E293B] hover:bg-slate-700 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setSection(item.id as any)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    section === item.id
                      ? "bg-[#10B981] text-slate-950"
                      : "text-slate-300 hover:bg-[#1E293B]"
                  }`}
                >
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="pt-6 border-t border-slate-800 mt-6 space-y-3">
            <div className="text-xs">
              <p className="font-semibold text-slate-200">{user.FullName}</p>
              <p className="text-slate-400 truncate">{user.Email}</p>
            </div>
            <button
              onClick={onLogout}
              className="w-full bg-[#1E293B] hover:bg-slate-700 py-2 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Switch Role / Logout
            </button>
          </div>
        </aside>
      )}

      <main className="flex-1 p-6 md:p-8 overflow-y-auto space-y-8">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800 pb-5">
          <div className="flex items-start sm:items-center gap-3">
            <button
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="bg-[#1E293B] hover:bg-slate-700 border border-slate-700 text-slate-200 px-3 py-2 rounded-lg text-xs font-semibold shrink-0 cursor-pointer"
            >
              {sidebarOpen ? "◀ Hide Menu" : "☰ Show Menu"}
            </button>
            <div>
              <h1 className="text-2xl font-bold capitalize">
                {navItems.find((n) => n.id === section)?.label}
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                {isOwner
                  ? "Owner Governance • Recognized Paid Revenue, Cost Margins & Payment Gateway Trails"
                  : "Staff Operations • Payment Verification, Order Fulfillment & Stock Control"}
              </p>
            </div>
          </div>
          {lowStockProducts.length > 0 && (
            <button
              onClick={() => setSection("inventory")}
              className="bg-amber-500/15 border border-amber-500/40 text-amber-300 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
            >
              ⚠️ {lowStockProducts.length} Low Stock Alert(s)
            </button>
          )}
        </header>

        {/* SECTION 1: DASHBOARD */}
        {section === "dashboard" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4">
              <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-4">
                <p className="text-[11px] text-slate-400 uppercase">Recognized Revenue (Paid)</p>
                <p className="text-xl font-bold text-[#10B981] mt-1.5">
                  {formatPHP(data.kpis.NetRevenue)}
                </p>
              </div>
              <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-4">
                <p className="text-[11px] text-slate-400 uppercase">
                  Net Profit {isOwner ? "" : "(Locked)"}
                </p>
                <p
                  className={`text-xl font-bold mt-1.5 ${
                    isOwner ? "text-amber-400" : "text-slate-500"
                  }`}
                >
                  {isOwner ? formatPHP(data.kpis.NetProfit) : "Owner Only"}
                </p>
              </div>
              <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-4">
                <p className="text-[11px] text-slate-400 uppercase">Total Active Orders</p>
                <p className="text-xl font-bold mt-1.5">{data.kpis.TotalOrders}</p>
              </div>
              <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-4">
                <p className="text-[11px] text-slate-400 uppercase">Products in Stock</p>
                <p className="text-xl font-bold text-[#38BDF8] mt-1.5">
                  {data.kpis.ProductsInStock}
                </p>
              </div>
              <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-4">
                <p className="text-[11px] text-slate-400 uppercase">Low Stock Items</p>
                <p className="text-xl font-bold text-amber-400 mt-1.5">
                  {data.kpis.LowStockCount}
                </p>
              </div>
              <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-4">
                <p className="text-[11px] text-slate-400 uppercase">Pending Orders</p>
                <p className="text-xl font-bold text-rose-400 mt-1.5">
                  {data.kpis.PendingOrders}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-6">
                <h2 className="text-base font-bold mb-1">Revenue by PC Component Category</h2>
                <p className="text-xs text-slate-400 mb-4">Star Join: FactRevenue ⋈ DimProduct</p>
                <div className="space-y-3.5">
                  {data.byCategory.map((c) => {
                    const totalCat = data.byCategory.reduce((s, x) => s + x.NetRevenue, 0);
                    const pct = totalCat > 0 ? Math.round((c.NetRevenue / totalCat) * 100) : 0;
                    return (
                      <div key={c.Category}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-semibold">
                            {c.Category} ({c.UnitsSold} sold)
                          </span>
                          <span className="text-[#10B981] font-bold">
                            {formatPHP(c.NetRevenue)} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full bg-[#0F172A] h-2.5 rounded-full overflow-hidden">
                          <div
                            className="bg-[#10B981] h-full rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-6">
                <h2 className="text-base font-bold mb-1">Sales by Channel & Payment Method</h2>
                <p className="text-xs text-slate-400 mb-4">Star Join: FactRevenue ⋈ DimChannel</p>
                <div className="space-y-3">
                  {data.byChannel.map((ch, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between bg-[#0F172A] border border-slate-800 px-4 py-3 rounded-lg text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-100">{ch.ChannelName}</p>
                        <p className="text-slate-400">
                          {ch.PaymentMethod} • {ch.Transactions} line items
                        </p>
                      </div>
                      <span className="font-bold text-[#38BDF8]">{formatPHP(ch.NetRevenue)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {isOwner && (
              <div className="bg-[#1E293B] border border-amber-500/30 rounded-xl p-6 overflow-x-auto">
                <h2 className="text-base font-bold text-amber-300 mb-1">
                  Owner Profit & Cost Analysis (Confidential)
                </h2>
                <p className="text-xs text-slate-400 mb-4">
                  Supplier purchase cost vs. retail price and gross margin % (hidden from Staff)
                </p>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-700 text-slate-400 uppercase">
                      <th className="py-2 pr-3">Component</th>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 pr-3 text-right">Purchase Cost</th>
                      <th className="py-2 pr-3 text-right">Selling Price</th>
                      <th className="py-2 pr-3 text-right">Gross Profit / Unit</th>
                      <th className="py-2 text-right">Margin %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {products.slice(0, 8).map((p) => {
                      const cost = p.UnitCost ?? 0;
                      const profit = p.SellingPrice - cost;
                      const margin =
                        p.SellingPrice > 0 ? ((profit / p.SellingPrice) * 100).toFixed(1) : "0.0";
                      return (
                        <tr key={p.ProductID}>
                          <td className="py-2.5 pr-3 font-medium">{p.ProductName}</td>
                          <td className="py-2.5 pr-3 text-slate-400">{p.Category}</td>
                          <td className="py-2.5 pr-3 text-right text-slate-300">
                            {formatPHP(cost)}
                          </td>
                          <td className="py-2.5 pr-3 text-right">{formatPHP(p.SellingPrice)}</td>
                          <td className="py-2.5 pr-3 text-right font-bold text-[#10B981]">
                            {formatPHP(profit)}
                          </td>
                          <td className="py-2.5 text-right text-amber-300 font-semibold">
                            {margin}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* SECTION 2: SALES ORDERS */}
        {section === "sales" && (
          <div className="space-y-6">
            <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-6 overflow-x-auto">
              <h2 className="text-base font-bold mb-1">
                Sales Orders — Decoupled Payment & Fulfillment Control
              </h2>
              <p className="text-xs text-slate-400 mb-4">
                Track financial settlement independently from warehouse fulfillment status
              </p>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-700 text-slate-400 uppercase">
                    <th className="py-2 pr-2">Order #</th>
                    <th className="py-2 pr-2">Component</th>
                    <th className="py-2 pr-2">Customer & Shipping</th>
                    <th className="py-2 pr-2">Method / Ref</th>
                    <th className="py-2 pr-2 text-right">Net Total</th>
                    <th className="py-2 pr-2">Payment Status</th>
                    <th className="py-2 text-right">Order Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {data.recentTransactions.map((tx) => (
                    <tr key={tx.RevenueID}>
                      <td className="py-2.5 pr-2 font-mono text-[#10B981] font-bold">
                        {tx.OrderNumber}
                      </td>
                      <td className="py-2.5 pr-2">
                        {tx.ProductName} (x{tx.QuantitySold})
                      </td>
                      <td className="py-2.5 pr-2">
                        <p className="font-medium text-slate-200">{tx.CustomerName}</p>
                        {tx.ShippingAddress && (
                          <p className="text-[11px] text-slate-400">{tx.ShippingAddress}</p>
                        )}
                      </td>
                      <td className="py-2.5 pr-2">
                        <p className="text-slate-200">{tx.PaymentMethod}</p>
                        {tx.PaymentGatewayRef && (
                          <p className="text-[10px] font-mono text-slate-400">
                            {tx.PaymentGatewayRef}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 pr-2 text-right font-semibold">
                        {formatPHP(tx.NetRevenue)}
                      </td>
                      <td className="py-2.5 pr-2">
                        <select
                          value={tx.PaymentStatus}
                          onChange={async (e) => {
                            await fetch(`${API_BASE}/orders/${tx.OrderNumber}/payment`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                paymentStatus: e.target.value,
                                userId: user.UserID,
                                userRole: user.Role,
                              }),
                            });
                            await refreshAll();
                          }}
                          className={`border rounded px-2 py-1 text-xs font-semibold ${paymentBadgeClass(
                            tx.PaymentStatus
                          )}`}
                        >
                          {["Pending", "Paid", "Failed", "Refunded"].map((ps) => (
                            <option key={ps} value={ps} className="bg-[#0F172A] text-slate-100">
                              {ps}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 text-right">
                        <select
                          value={tx.OrderStatus}
                          onChange={async (e) => {
                            await fetch(`${API_BASE}/orders/${tx.OrderNumber}/status`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                status: e.target.value,
                                userId: user.UserID,
                                userRole: user.Role,
                              }),
                            });
                            await refreshAll();
                          }}
                          className="bg-[#0F172A] border border-slate-700 rounded px-2 py-1 text-xs"
                        >
                          {[
                            "Pending",
                            "Confirmed",
                            "Processing",
                            "Shipped",
                            "Delivered",
                            "Cancelled",
                          ].map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await fetch(`${API_BASE}/transactions`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    ...posSaleForm,
                    processedByUserId: user.UserID,
                    userRole: user.Role,
                  }),
                });
                setPosSaleForm({
                  ...posSaleForm,
                  orderNumber: `POS-${Math.floor(300 + Math.random() * 699)}`,
                });
                await refreshAll();
              }}
              className="bg-[#1E293B] border border-slate-800 rounded-xl p-6 grid grid-cols-1 md:grid-cols-6 gap-3 items-end"
            >
              <div className="md:col-span-6">
                <h3 className="text-sm font-bold">Quick Walk-In / Showroom POS Entry</h3>
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Order #</label>
                <input
                  type="text"
                  required
                  value={posSaleForm.orderNumber}
                  onChange={(e) => setPosSaleForm({ ...posSaleForm, orderNumber: e.target.value })}
                  className="w-full mt-1 bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-[11px] text-slate-400">PC Component</label>
                <select
                  value={posSaleForm.productId}
                  onChange={(e) => {
                    const pid = Number(e.target.value);
                    const prod = products.find((p) => p.ProductID === pid);
                    const price = prod?.SellingPrice ?? 0;
                    setPosSaleForm({
                      ...posSaleForm,
                      productId: pid,
                      unitPrice: price,
                      taxAmount: Number((price * posSaleForm.quantitySold * 0.12).toFixed(2)),
                    });
                  }}
                  className="w-full mt-1 bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                >
                  {products.map((p) => (
                    <option key={p.ProductID} value={p.ProductID}>
                      {p.ProductName} ({formatPHP(p.SellingPrice)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Customer</label>
                <select
                  value={posSaleForm.customerId}
                  onChange={(e) =>
                    setPosSaleForm({ ...posSaleForm, customerId: Number(e.target.value) })
                  }
                  className="w-full mt-1 bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                >
                  {dims?.customers.map((c) => (
                    <option key={c.CustomerID} value={c.CustomerID}>
                      {c.FullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Qty</label>
                <input
                  type="number"
                  min={1}
                  value={posSaleForm.quantitySold}
                  onChange={(e) => {
                    const q = Number(e.target.value);
                    setPosSaleForm({
                      ...posSaleForm,
                      quantitySold: q,
                      taxAmount: Number((posSaleForm.unitPrice * q * 0.12).toFixed(2)),
                    });
                  }}
                  className="w-full mt-1 bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="bg-[#10B981] text-slate-950 font-bold py-2 px-4 rounded-lg text-xs cursor-pointer"
              >
                + Record POS Sale
              </button>
            </form>
          </div>
        )}

        {/* SECTION 3: PAYMENTS LEDGER */}
        {section === "payments" && (
          <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-6 overflow-x-auto">
            <h2 className="text-base font-bold mb-1">Online Payment Gateway Transactions</h2>
            <p className="text-xs text-slate-400 mb-4">
              Tracks GCash Direct Sandbox, Maya Business Sandbox, InstaPay/PESONet, and Cash on
              Delivery settlements
            </p>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400 uppercase">
                  <th className="py-2 pr-2">Order #</th>
                  <th className="py-2 pr-2">Gateway Provider</th>
                  <th className="py-2 pr-2">Method</th>
                  <th className="py-2 pr-2">Gateway Ref ID</th>
                  <th className="py-2 pr-2 text-right">Amount</th>
                  <th className="py-2 pr-2">Status</th>
                  <th className="py-2 text-right">Paid Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {payments.map((pay) => (
                  <tr key={pay.PaymentID}>
                    <td className="py-2.5 pr-2 font-mono text-[#10B981] font-bold">
                      {pay.OrderNumber}
                    </td>
                    <td className="py-2.5 pr-2">{pay.GatewayProvider}</td>
                    <td className="py-2.5 pr-2 font-semibold">{pay.PaymentMethod}</td>
                    <td className="py-2.5 pr-2 font-mono text-slate-300">{pay.GatewayReference}</td>
                    <td className="py-2.5 pr-2 text-right font-bold">{formatPHP(pay.Amount)}</td>
                    <td className="py-2.5 pr-2">
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${paymentBadgeClass(
                          pay.PaymentStatus
                        )}`}
                      >
                        {pay.PaymentStatus}
                      </span>
                    </td>
                    <td className="py-2.5 text-right text-slate-400">
                      {pay.PaidAt || "Awaiting Settlement"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* SECTION 4: INVENTORY */}
        {section === "inventory" && (
          <div className="space-y-6">
            {lowStockProducts.length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-4">
                <h3 className="text-sm font-bold text-amber-300 mb-2">
                  Low Stock Alerts (At or Below Minimum Threshold)
                </h3>
                <div className="flex flex-wrap gap-2">
                  {lowStockProducts.map((p) => (
                    <span
                      key={p.ProductID}
                      className="bg-[#0F172A] border border-amber-500/30 px-3 py-1.5 rounded-lg text-xs"
                    >
                      <strong>{p.ProductName}</strong> — {p.StockQty} left (Min: {p.MinStockLevel})
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="space-y-6">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await fetch(`${API_BASE}/products`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        ...newProd,
                        userId: user.UserID,
                        userRole: user.Role,
                      }),
                    });
                    setNewProd({ ...newProd, sku: "", productName: "", brand: "", specSummary: "" });
                    await refreshAll();
                  }}
                  className="bg-[#1E293B] border border-slate-800 rounded-xl p-5 space-y-3"
                >
                  <h2 className="text-sm font-bold">Add PC Hardware Component</h2>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="SKU (e.g. GPU-4080)"
                      value={newProd.sku}
                      onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })}
                      className="bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                    />
                    <select
                      value={newProd.category}
                      onChange={(e) => setNewProd({ ...newProd, category: e.target.value })}
                      className="bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                    >
                      {["CPU", "GPU", "Motherboard", "RAM", "Storage", "PSU", "Case", "Cooling"].map(
                        (c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Product Name"
                    value={newProd.productName}
                    onChange={(e) => setNewProd({ ...newProd, productName: e.target.value })}
                    className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Brand"
                      value={newProd.brand}
                      onChange={(e) => setNewProd({ ...newProd, brand: e.target.value })}
                      className="bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Socket (AM4/AM5/LGA1700)"
                      value={newProd.socketType}
                      onChange={(e) => setNewProd({ ...newProd, socketType: e.target.value })}
                      className="bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Technical Specs"
                    value={newProd.specSummary}
                    onChange={(e) => setNewProd({ ...newProd, specSummary: e.target.value })}
                    className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400">Supplier Cost</label>
                      <input
                        type="number"
                        required
                        value={newProd.unitCost}
                        onChange={(e) =>
                          setNewProd({ ...newProd, unitCost: Number(e.target.value) })
                        }
                        className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400">Retail Price</label>
                      <input
                        type="number"
                        required
                        value={newProd.sellingPrice}
                        onChange={(e) =>
                          setNewProd({ ...newProd, sellingPrice: Number(e.target.value) })
                        }
                        className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400">Initial Stock</label>
                      <input
                        type="number"
                        required
                        value={newProd.stockQty}
                        onChange={(e) =>
                          setNewProd({ ...newProd, stockQty: Number(e.target.value) })
                        }
                        className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-[#10B981] text-slate-950 font-bold py-2 rounded-lg text-xs cursor-pointer"
                  >
                    + Save Component
                  </button>
                </form>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await fetch(`${API_BASE}/inventory/adjust`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        ...adjustForm,
                        userId: user.UserID,
                        userRole: user.Role,
                      }),
                    });
                    await refreshAll();
                  }}
                  className="bg-[#1E293B] border border-slate-800 rounded-xl p-5 space-y-3"
                >
                  <h2 className="text-sm font-bold">Record Stock Adjustment</h2>
                  <select
                    value={adjustForm.productId}
                    onChange={(e) =>
                      setAdjustForm({ ...adjustForm, productId: Number(e.target.value) })
                    }
                    className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                  >
                    {products.map((p) => (
                      <option key={p.ProductID} value={p.ProductID}>
                        {p.SKU} — {p.ProductName} (Cur: {p.StockQty})
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      required
                      value={adjustForm.quantityChange}
                      onChange={(e) =>
                        setAdjustForm({ ...adjustForm, quantityChange: Number(e.target.value) })
                      }
                      className="bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={adjustForm.reason}
                      onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                      className="bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-[#38BDF8] text-slate-950 font-bold py-2 rounded-lg text-xs cursor-pointer"
                  >
                    Log Inventory Adjustment
                  </button>
                </form>
              </div>

              <div className="lg:col-span-2 space-y-6">
                <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-6 overflow-x-auto">
                  <h2 className="text-base font-bold mb-3">DimProduct Hardware Catalog</h2>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-700 text-slate-400 uppercase">
                        <th className="py-2 pr-2">SKU</th>
                        <th className="py-2 pr-2">Component</th>
                        {isOwner && <th className="py-2 pr-2 text-right">Cost</th>}
                        <th className="py-2 pr-2 text-right">Price</th>
                        <th className="py-2 text-right">Stock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {products.map((p) => (
                        <tr key={p.ProductID}>
                          <td className="py-2.5 pr-2 font-mono text-[#38BDF8]">{p.SKU}</td>
                          <td className="py-2.5 pr-2 font-medium">{p.ProductName}</td>
                          {isOwner && (
                            <td className="py-2.5 pr-2 text-right text-amber-300">
                              {formatPHP(p.UnitCost)}
                            </td>
                          )}
                          <td className="py-2.5 pr-2 text-right font-semibold">
                            {formatPHP(p.SellingPrice)}
                          </td>
                          <td className="py-2.5 text-right">
                            <span
                              className={`px-2 py-0.5 rounded font-bold ${
                                p.StockQty <= p.MinStockLevel
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "bg-emerald-500/15 text-emerald-300"
                              }`}
                            >
                              {p.StockQty}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-6 overflow-x-auto">
                  <h2 className="text-base font-bold mb-3">Inventory Movement Ledger</h2>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-700 text-slate-400 uppercase">
                        <th className="py-2 pr-2">Timestamp</th>
                        <th className="py-2 pr-2">Product</th>
                        <th className="py-2 pr-2">Movement</th>
                        <th className="py-2 pr-2">Ref #</th>
                        <th className="py-2 text-right">Qty Delta</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {movements.map((m) => (
                        <tr key={m.MovementID}>
                          <td className="py-2 pr-2 text-slate-400">{m.MovementDate}</td>
                          <td className="py-2 pr-2 font-medium">{m.ProductName}</td>
                          <td className="py-2 pr-2">{m.MovementType}</td>
                          <td className="py-2 pr-2 font-mono text-slate-300">{m.ReferenceNumber}</td>
                          <td
                            className={`py-2 text-right font-bold ${
                              m.QuantityChange >= 0 ? "text-[#10B981]" : "text-rose-400"
                            }`}
                          >
                            {m.QuantityChange >= 0 ? `+${m.QuantityChange}` : m.QuantityChange}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 5: PURCHASE ORDERS */}
        {section === "purchase_orders" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await fetch(`${API_BASE}/purchase-orders`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    ...poForm,
                    userId: user.UserID,
                    userRole: user.Role,
                  }),
                });
                await refreshAll();
              }}
              className="bg-[#1E293B] border border-slate-800 rounded-xl p-6 space-y-3 h-fit"
            >
              <h2 className="text-base font-bold">Create Supplier Purchase Order</h2>
              <select
                value={poForm.supplierId}
                onChange={(e) => setPoForm({ ...poForm, supplierId: Number(e.target.value) })}
                className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
              >
                {suppliers.map((s) => (
                  <option key={s.SupplierID} value={s.SupplierID}>
                    {s.SupplierName} ({s.LeadTimeDays}d lead)
                  </option>
                ))}
              </select>
              <select
                value={poForm.productId}
                onChange={(e) => setPoForm({ ...poForm, productId: Number(e.target.value) })}
                className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
              >
                {products.map((p) => (
                  <option key={p.ProductID} value={p.ProductID}>
                    {p.SKU} — {p.ProductName} (Stock: {p.StockQty})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  value={poForm.quantityOrdered}
                  onChange={(e) =>
                    setPoForm({ ...poForm, quantityOrdered: Number(e.target.value) })
                  }
                  className="bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  value={poForm.unitCost}
                  onChange={(e) => setPoForm({ ...poForm, unitCost: Number(e.target.value) })}
                  className="bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-[#10B981] text-slate-950 font-bold py-2.5 rounded-lg text-xs cursor-pointer"
              >
                + Issue Purchase Order
              </button>
            </form>

            <div className="lg:col-span-2 bg-[#1E293B] border border-slate-800 rounded-xl p-6 overflow-x-auto">
              <h2 className="text-base font-bold mb-3">Purchase Orders & Goods Receiving</h2>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-700 text-slate-400 uppercase">
                    <th className="py-2 pr-2">PO Number</th>
                    <th className="py-2 pr-2">Supplier</th>
                    <th className="py-2 pr-2">Items</th>
                    {isOwner && <th className="py-2 pr-2 text-right">Total Cost</th>}
                    <th className="py-2 pr-2">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {purchaseOrders.map((po) => (
                    <tr key={po.PurchaseOrderID}>
                      <td className="py-2.5 pr-2 font-mono text-[#38BDF8]">{po.PONumber}</td>
                      <td className="py-2.5 pr-2">{po.SupplierName}</td>
                      <td className="py-2.5 pr-2 text-slate-300">{po.ItemsSummary}</td>
                      {isOwner && (
                        <td className="py-2.5 pr-2 text-right font-semibold">
                          {formatPHP(po.TotalCost)}
                        </td>
                      )}
                      <td className="py-2.5 pr-2">{po.Status}</td>
                      <td className="py-2.5 text-right">
                        {po.Status === "Ordered" ? (
                          <button
                            onClick={async () => {
                              await fetch(
                                `${API_BASE}/purchase-orders/${po.PurchaseOrderID}/receive`,
                                {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ userId: user.UserID }),
                                }
                              );
                              await refreshAll();
                            }}
                            className="bg-[#10B981] text-slate-950 font-bold px-3 py-1 rounded text-xs cursor-pointer"
                          >
                            Receive Stock
                          </button>
                        ) : (
                          <span className="text-slate-500">Received {po.ReceivedDate}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SECTION 6: SUPPLIERS */}
        {section === "suppliers" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await fetch(`${API_BASE}/suppliers`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    ...supplierForm,
                    userId: user.UserID,
                    userRole: user.Role,
                  }),
                });
                setSupplierForm({
                  supplierName: "",
                  contactPerson: "",
                  email: "",
                  phone: "",
                  leadTimeDays: 3,
                });
                await refreshAll();
              }}
              className="bg-[#1E293B] border border-slate-800 rounded-xl p-6 space-y-3 h-fit"
            >
              <h2 className="text-base font-bold">Register Hardware Supplier</h2>
              <input
                type="text"
                required
                placeholder="Supplier Company Name"
                value={supplierForm.supplierName}
                onChange={(e) =>
                  setSupplierForm({ ...supplierForm, supplierName: e.target.value })
                }
                className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                placeholder="Account Contact Person"
                value={supplierForm.contactPerson}
                onChange={(e) =>
                  setSupplierForm({ ...supplierForm, contactPerson: e.target.value })
                }
                className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
              />
              <input
                type="email"
                required
                placeholder="Supplier Email"
                value={supplierForm.email}
                onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })}
                className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Phone"
                  value={supplierForm.phone}
                  onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })}
                  className="bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  value={supplierForm.leadTimeDays}
                  onChange={(e) =>
                    setSupplierForm({ ...supplierForm, leadTimeDays: Number(e.target.value) })
                  }
                  className="bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-[#10B981] text-slate-950 font-bold py-2.5 rounded-lg text-xs cursor-pointer"
              >
                + Save Supplier
              </button>
            </form>

            <div className="lg:col-span-2 bg-[#1E293B] border border-slate-800 rounded-xl p-6 overflow-x-auto">
              <h2 className="text-base font-bold mb-3">Approved PC Hardware Distributors</h2>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-700 text-slate-400 uppercase">
                    <th className="py-2 pr-2">Distributor</th>
                    <th className="py-2 pr-2">Contact</th>
                    <th className="py-2 pr-2">Email / Phone</th>
                    <th className="py-2 text-right">Lead Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {suppliers.map((s) => (
                    <tr key={s.SupplierID}>
                      <td className="py-2.5 pr-2 font-semibold">{s.SupplierName}</td>
                      <td className="py-2.5 pr-2">{s.ContactPerson}</td>
                      <td className="py-2.5 pr-2 text-slate-400">
                        {s.Email} • {s.Phone}
                      </td>
                      <td className="py-2.5 text-right text-[#38BDF8]">{s.LeadTimeDays} days</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SECTION 7: STAFF MANAGEMENT */}
        {section === "staff" && isOwner && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await fetch(`${API_BASE}/users`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ ...staffForm, adminUserId: user.UserID }),
                });
                setStaffForm({ fullName: "", email: "", password: "staff123", role: "Admin" });
                await refreshAll();
              }}
              className="bg-[#1E293B] border border-amber-500/30 rounded-xl p-6 space-y-3 h-fit"
            >
              <h2 className="text-base font-bold text-amber-300">Provision Staff / Owner Account</h2>
              <input
                type="text"
                required
                placeholder="Full Name"
                value={staffForm.fullName}
                onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={staffForm.email}
                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                placeholder="Password"
                value={staffForm.password}
                onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
              />
              <select
                value={staffForm.role}
                onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value as Role })}
                className="w-full bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-2 text-xs"
              >
                <option value="Admin">Admin (Staff)</option>
                <option value="SuperAdmin">SuperAdmin (Owner)</option>
              </select>
              <button
                type="submit"
                className="w-full bg-amber-500 text-slate-950 font-bold py-2.5 rounded-lg text-xs cursor-pointer"
              >
                + Create Account
              </button>
            </form>

            <div className="lg:col-span-2 bg-[#1E293B] border border-slate-800 rounded-xl p-6 overflow-x-auto">
              <h2 className="text-base font-bold mb-3">Role-Based Access Control Directory</h2>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-700 text-slate-400 uppercase">
                    <th className="py-2 pr-2">User</th>
                    <th className="py-2 pr-2">Email</th>
                    <th className="py-2 pr-2">Role</th>
                    <th className="py-2 pr-2">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {usersList.map((u) => (
                    <tr key={u.UserID}>
                      <td className="py-2.5 pr-2 font-medium">{u.FullName}</td>
                      <td className="py-2.5 pr-2 text-slate-400">{u.Email}</td>
                      <td className="py-2.5 pr-2">{u.Role}</td>
                      <td className="py-2.5 pr-2">
                        <span className={u.IsActive ? "text-[#10B981]" : "text-rose-400"}>
                          {u.IsActive ? "Active" : "Suspended"}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        {u.UserID !== user.UserID && (
                          <button
                            onClick={async () => {
                              await fetch(`${API_BASE}/users/${u.UserID}/toggle`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ adminUserId: user.UserID }),
                              });
                              await refreshAll();
                            }}
                            className="bg-[#0F172A] hover:bg-slate-800 border border-slate-700 px-2.5 py-1 rounded text-xs cursor-pointer"
                          >
                            {u.IsActive ? "Suspend" : "Activate"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SECTION 8: FINANCIAL REPORTS */}
        {section === "reports" && isOwner && (
          <div className="bg-[#1E293B] border border-amber-500/30 rounded-xl p-6 overflow-x-auto space-y-4">
            <h2 className="text-base font-bold text-amber-300">
              Complete Product Profitability & Margin Report
            </h2>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400 uppercase">
                  <th className="py-2 pr-2">SKU</th>
                  <th className="py-2 pr-2">Product</th>
                  <th className="py-2 pr-2 text-right">Purchase Cost</th>
                  <th className="py-2 pr-2 text-right">Selling Price</th>
                  <th className="py-2 pr-2 text-right">Gross Profit</th>
                  <th className="py-2 text-right">Margin %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {products.map((p) => {
                  const cost = p.UnitCost ?? 0;
                  const profit = p.SellingPrice - cost;
                  const margin =
                    p.SellingPrice > 0 ? ((profit / p.SellingPrice) * 100).toFixed(1) : "0.0";
                  return (
                    <tr key={p.ProductID}>
                      <td className="py-2.5 pr-2 font-mono text-[#38BDF8]">{p.SKU}</td>
                      <td className="py-2.5 pr-2 font-medium">{p.ProductName}</td>
                      <td className="py-2.5 pr-2 text-right">{formatPHP(cost)}</td>
                      <td className="py-2.5 pr-2 text-right">{formatPHP(p.SellingPrice)}</td>
                      <td className="py-2.5 pr-2 text-right font-bold text-[#10B981]">
                        {formatPHP(profit)}
                      </td>
                      <td className="py-2.5 text-right text-amber-300 font-bold">{margin}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* SECTION 9: AUDIT LOGS */}
        {section === "audit" && isOwner && (
          <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-6 overflow-x-auto">
            <h2 className="text-base font-bold mb-3">System Audit Logs (Governance Trail)</h2>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400 uppercase">
                  <th className="py-2 pr-2">Timestamp</th>
                  <th className="py-2 pr-2">User</th>
                  <th className="py-2 pr-2">Role</th>
                  <th className="py-2 pr-2">Action</th>
                  <th className="py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {auditLogs.map((log) => (
                  <tr key={log.AuditID}>
                    <td className="py-2 pr-2 text-slate-400">{log.Timestamp}</td>
                    <td className="py-2 pr-2 font-medium">{log.UserName}</td>
                    <td className="py-2 pr-2">{log.UserRole}</td>
                    <td className="py-2 pr-2 font-mono text-amber-300">{log.ActionType}</td>
                    <td className="py-2 text-slate-300">{log.Details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}