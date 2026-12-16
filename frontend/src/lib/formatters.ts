export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ||
  (typeof window !== "undefined"
    ? `http://${window.location.hostname}:5001/api`
    : "http://localhost:5001/api");
export const SESSION_KEY = "pcforge_erp_session_v1";

export const DEMO_ACCOUNTS = [
  {
    label: "SuperAdmin (Owner)",
    email: "owner@pcforge.ph",
    password: "owner123",
    desc: "Full financial KPIs, Gross Profit & Margin %, Payment Gateway Logs, Audit Logs & Staff",
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  },
  {
    label: "Admin (Staff)",
    email: "staff@pcforge.ph",
    password: "staff123",
    desc: "Order fulfillment & payment status verification, PO receiving, inventory adjustments",
    badge: "bg-sky-500/15 text-sky-300 border-sky-500/40",
  },
  {
    label: "Customer (PC Builder)",
    email: "alvin@gamer.ph",
    password: "cust123",
    desc: "Custom PC Builder + GCash/Maya/Card/COD Online Checkout & Official Receipt",
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  },
];

export const PAYMENT_OPTIONS = [
  {
    method: "GCash",
    provider: "GCash Direct Sandbox",
    badge: "Instant E-Wallet",
    desc: "Instant QR / mobile approval via GCash e-wallet",
  },
  {
    method: "Maya",
    provider: "Maya Business Sandbox",
    badge: "Instant E-Wallet",
    desc: "Instant checkout via Maya Wallet / QR Ph",
  },
  {
    method: "Credit Card",
    provider: "Visa / Mastercard 3DS Sandbox",
    badge: "Visa / Mastercard",
    desc: "3DS-secured Visa or Mastercard payment",
  },
  {
    method: "Bank Transfer",
    provider: "InstaPay / PESONet",
    badge: "Direct Bank",
    desc: "BDO / BPI / UnionBank online transfer",
  },
  {
    method: "COD",
    provider: "Cash on Delivery",
    badge: "Pay Upon Delivery",
    desc: "Pay cash to courier upon hardware delivery (remains Pending until collected)",
  },
];

export const formatPHP = (val: number | null | undefined) =>
  val === null || val === undefined
    ? "Restricted"
    : new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(val);

export const paymentBadgeClass = (status: string) => {
  switch (status) {
    case "Paid":
      return "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";
    case "Pending":
      return "bg-amber-500/20 text-amber-300 border-amber-500/40";
    case "Failed":
      return "bg-rose-500/20 text-rose-300 border-rose-500/40";
    case "Refunded":
      return "bg-purple-500/20 text-purple-300 border-purple-500/40";
    default:
      return "bg-slate-700 text-slate-300";
  }
};