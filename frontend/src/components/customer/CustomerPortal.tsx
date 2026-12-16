"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Product, UserSession } from "@/types/erp";
import { API_BASE, formatPHP, paymentBadgeClass } from "@/lib/formatters";
import CheckoutModal, { ActivePaymentIntent } from "./CheckoutModal";

interface CustomerPortalProps {
  user: UserSession;
  onLogout: () => void;
}

export default function CustomerPortal({ user, onLogout }: CustomerPortalProps) {
  const [tab, setTab] = useState<"builder" | "browse" | "wishlist" | "orders">("builder");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [savedBuilds, setSavedBuilds] = useState<any[]>([]);
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [cart, setCart] = useState<{ product: Product; quantity: number }[]>([]);
  const [buildName, setBuildName] = useState("My Custom Gaming Rig");
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [browseCat, setBrowseCat] = useState("All");

  // Checkout Modal State
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<
    "shipping_payment" | "gateway_sandbox" | "receipt"
  >("shipping_payment");
  const [shippingAddress, setShippingAddress] = useState(
    "Blk 4 Lot 12, Lamitan / Bongao Highway, BARMM"
  );
  const [contactPhone, setContactPhone] = useState("+63 917 884 2210");
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("GCash");
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [activeIntent, setActiveIntent] = useState<ActivePaymentIntent | null>(null);

  const BUILDER_SLOTS = ["CPU", "Motherboard", "GPU", "RAM", "Storage", "PSU", "Case", "Cooling"];
  const [selectedParts, setSelectedParts] = useState<Record<string, number | null>>({
    CPU: null,
    Motherboard: null,
    GPU: null,
    RAM: null,
    Storage: null,
    PSU: null,
    Case: null,
    Cooling: null,
  });

  const loadCustomerData = async () => {
    const custId = user.CustomerID || 1;
    const [prodRes, ordRes, bldRes] = await Promise.all([
      fetch(`${API_BASE}/products?role=Customer`),
      fetch(`${API_BASE}/orders/customer/${custId}`),
      fetch(`${API_BASE}/builds/${custId}`),
    ]);
    setProducts(await prodRes.json());
    setOrders(await ordRes.json());
    setSavedBuilds(await bldRes.json());
  };

  useEffect(() => {
    loadCustomerData();
  }, [user.CustomerID]);

  const chosen = useMemo(() => {
    const map: Record<string, Product | undefined> = {};
    for (const slot of BUILDER_SLOTS) {
      const pid = selectedParts[slot];
      map[slot] = products.find((p) => p.ProductID === pid);
    }
    return map;
  }, [selectedParts, products]);

  const compatibility = useMemo(() => {
    const issues: { title: string; detail: string; suggestedProducts: Product[] }[] = [];
    const cpu = chosen.CPU;
    const mobo = chosen.Motherboard;
    const ram = chosen.RAM;
    const pcCase = chosen.Case;
    const gpu = chosen.GPU;
    const psu = chosen.PSU;

    if (cpu && mobo && cpu.SocketType && mobo.SocketType && cpu.SocketType !== mobo.SocketType) {
      issues.push({
        title: "Incompatible CPU & Motherboard Socket",
        detail: `The ${cpu.ProductName} uses the ${cpu.SocketType} socket, while the ${mobo.ProductName} uses ${mobo.SocketType}.`,
        suggestedProducts: products.filter(
          (p) => p.Category === "Motherboard" && p.SocketType === cpu.SocketType && p.StockQty > 0
        ),
      });
    }

    if (mobo && ram && mobo.RamType && ram.RamType && mobo.RamType !== ram.RamType) {
      issues.push({
        title: "Incompatible RAM Generation",
        detail: `${mobo.ProductName} requires ${mobo.RamType} memory, but ${ram.ProductName} is ${ram.RamType}.`,
        suggestedProducts: products.filter(
          (p) => p.Category === "RAM" && p.RamType === mobo.RamType && p.StockQty > 0
        ),
      });
    }

    if (pcCase && mobo && pcCase.FormFactor === "mATX" && mobo.FormFactor === "ATX") {
      issues.push({
        title: "Motherboard Too Large for Case",
        detail: `${mobo.ProductName} is a full ATX board and will not fit inside the mATX ${pcCase.ProductName}.`,
        suggestedProducts: products.filter(
          (p) => p.Category === "Case" && p.FormFactor === "ATX" && p.StockQty > 0
        ),
      });
    }

    if (gpu && pcCase && gpu.LengthMM && pcCase.LengthMM && gpu.LengthMM > pcCase.LengthMM) {
      issues.push({
        title: "GPU Length Exceeds Case Clearance",
        detail: `${gpu.ProductName} (${gpu.LengthMM}mm) exceeds ${pcCase.ProductName} max clearance (${pcCase.LengthMM}mm).`,
        suggestedProducts: products.filter(
          (p) =>
            p.Category === "Case" && (p.LengthMM ?? 0) >= (gpu.LengthMM ?? 0) && p.StockQty > 0
        ),
      });
    }

    const draw =
      (cpu?.Wattage ?? 0) +
      (mobo?.Wattage ?? 0) +
      (gpu?.Wattage ?? 0) +
      (ram?.Wattage ?? 0) +
      (chosen.Storage?.Wattage ?? 0) +
      (chosen.Cooling?.Wattage ?? 0) +
      50;

    const recommendedPsu = Math.ceil((draw * 1.35) / 50) * 50;

    if (psu && psu.Wattage < draw) {
      issues.push({
        title: "Insufficient Power Supply Wattage",
        detail: `Estimated system load is ~${draw}W (recommended ${recommendedPsu}W+), but selected PSU is ${psu.Wattage}W.`,
        suggestedProducts: products.filter(
          (p) => p.Category === "PSU" && p.Wattage >= recommendedPsu && p.StockQty > 0
        ),
      });
    }

    for (const slot of BUILDER_SLOTS) {
      const part = chosen[slot];
      if (part && part.StockQty <= 0) {
        issues.push({
          title: `${part.ProductName} is Out of Stock`,
          detail: `Please pick an in-stock alternative for ${slot}.`,
          suggestedProducts: products.filter((p) => p.Category === slot && p.StockQty > 0),
        });
      }
    }

    const selectedList = BUILDER_SLOTS.map((s) => chosen[s]).filter(Boolean) as Product[];
    const totalBuildPrice = selectedList.reduce((sum, p) => sum + p.SellingPrice, 0);

    return { issues, estimatedWattage: draw, recommendedPsu, selectedList, totalBuildPrice };
  }, [chosen, products]);

  const addBuildToCart = () => {
    if (compatibility.selectedList.length === 0) return;
    setCart((prev) => {
      const next = [...prev];
      for (const part of compatibility.selectedList) {
        const idx = next.findIndex((i) => i.product.ProductID === part.ProductID);
        if (idx >= 0) {
          next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        } else {
          next.push({ product: part, quantity: 1 });
        }
      }
      return next;
    });
    setBannerMsg("Complete PC Build added to your Shopping Cart! Proceed to Checkout when ready.");
  };

  const handleSaveBuild = async () => {
    if (compatibility.selectedList.length === 0) return;
    await fetch(`${API_BASE}/builds`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: user.CustomerID || 1,
        buildName,
        componentIds: compatibility.selectedList.map((p) => p.ProductID),
        estimatedWattage: compatibility.estimatedWattage,
        totalPrice: compatibility.totalBuildPrice,
      }),
    });
    setBannerMsg(`Saved configuration "${buildName}" to your profile!`);
    await loadCustomerData();
  };

  const handleCreatePendingOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setCheckoutLoading(true);
    try {
      const snapshot = cart.map((c) => ({
        name: c.product.ProductName,
        qty: c.quantity,
        price: c.product.SellingPrice,
      }));

      const res = await fetch(`${API_BASE}/orders/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: user.CustomerID || 1,
          paymentMethod: selectedPaymentMethod,
          shippingAddress,
          contactPhone,
          items: cart.map((c) => ({
            productId: c.product.ProductID,
            quantity: c.quantity,
            unitPrice: c.product.SellingPrice,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || "Checkout failed");
        return;
      }

      setCart([]);
      setActiveIntent({ ...json, itemsSnapshot: snapshot });
      await loadCustomerData();
      setCheckoutStep(selectedPaymentMethod === "COD" ? "receipt" : "gateway_sandbox");
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleGatewayOutcome = async (outcome: "Paid" | "Failed") => {
    if (!activeIntent) return;
    setCheckoutLoading(true);
    try {
      const res = await fetch(`${API_BASE}/payments/${activeIntent.orderNumber}/webhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outcome }),
      });
      const json = await res.json();
      setActiveIntent({
        ...activeIntent,
        paymentStatus: json.paymentStatus,
        orderStatus: json.orderStatus,
      });
      setCheckoutStep("receipt");
      await loadCustomerData();
    } finally {
      setCheckoutLoading(false);
    }
  };

  const cartSubtotal = cart.reduce((acc, i) => acc + i.product.SellingPrice * i.quantity, 0);
  const cartTotal = cartSubtotal * 1.12;

  return (
    <div className="min-h-screen bg-[#020617] text-[#F8FAFC] p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between bg-[#0F172A] border border-slate-800 rounded-2xl p-6 gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#10B981]">
              Customer Storefront • Online Checkout & PC Configurator
            </span>
            <h1 className="text-2xl font-bold mt-1">PCForge Custom PC Builder</h1>
            <p className="text-xs text-slate-400">
              Intelligent Compatibility Engine + GCash / Maya / Card / COD Checkout
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-semibold">{user.FullName}</p>
              <p className="text-xs text-[#10B981]">Customer Account</p>
            </div>
            <button
              onClick={onLogout}
              className="bg-[#1E293B] hover:bg-slate-700 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Switch Role / Logout
            </button>
          </div>
        </header>

        <nav className="flex flex-wrap gap-2">
          {[
            { id: "builder", label: "🖥️ Build Your Own PC (Compatibility Checker)" },
            { id: "browse", label: "🛍️ Browse PC Components" },
            { id: "wishlist", label: `❤️ Wishlist (${wishlist.length})` },
            { id: "orders", label: `📦 My Orders & Payment Status (${orders.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                tab === t.id
                  ? "bg-[#10B981] text-slate-950"
                  : "bg-[#0F172A] border border-slate-800 text-slate-300 hover:bg-[#1E293B]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {bannerMsg && (
          <div className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 px-4 py-3 rounded-xl text-xs flex justify-between items-center">
            <span>{bannerMsg}</span>
            <button onClick={() => setBannerMsg(null)} className="font-bold cursor-pointer">
              ✕
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            {tab === "builder" && (
              <>
                <div
                  className={`rounded-xl border p-5 ${
                    compatibility.issues.length > 0
                      ? "bg-rose-500/10 border-rose-500/50"
                      : "bg-emerald-500/10 border-emerald-500/40"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <h2
                        className={`text-sm font-bold ${
                          compatibility.issues.length > 0 ? "text-rose-300" : "text-emerald-300"
                        }`}
                      >
                        {compatibility.issues.length > 0
                          ? `🔴 Incompatible Components (${compatibility.issues.length} issue found)`
                          : "🟢 All Selected Components Are Compatible"}
                      </h2>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Estimated System Wattage: <strong>{compatibility.estimatedWattage}W</strong>{" "}
                        • Recommended PSU: <strong>{compatibility.recommendedPsu}W+</strong>
                      </p>
                    </div>
                    <span className="text-base font-bold text-[#10B981]">
                      Build Total: {formatPHP(compatibility.totalBuildPrice)}
                    </span>
                  </div>

                  {compatibility.issues.length > 0 && (
                    <div className="mt-4 space-y-3">
                      {compatibility.issues.map((iss, idx) => (
                        <div
                          key={idx}
                          className="bg-[#0F172A] border border-rose-500/40 rounded-lg p-3.5 text-xs space-y-2"
                        >
                          <p className="font-bold text-rose-300">{iss.title}</p>
                          <p className="text-slate-300">{iss.detail}</p>
                          {iss.suggestedProducts.length > 0 && (
                            <div className="pt-1 flex flex-wrap items-center gap-2">
                              <span className="text-slate-400">Compatible in-stock options:</span>
                              {iss.suggestedProducts.map((sug) => (
                                <button
                                  key={sug.ProductID}
                                  onClick={() =>
                                    setSelectedParts((prev) => ({
                                      ...prev,
                                      [sug.Category]: sug.ProductID,
                                    }))
                                  }
                                  className="bg-[#10B981] text-slate-950 font-bold px-2.5 py-1 rounded cursor-pointer"
                                >
                                  Switch to {sug.ProductName} ({formatPHP(sug.SellingPrice)})
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h3 className="text-base font-bold">Select PC Components</h3>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={buildName}
                        onChange={(e) => setBuildName(e.target.value)}
                        className="bg-[#0F172A] border border-slate-700 rounded-lg px-3 py-1.5 text-xs"
                        placeholder="Build Name"
                      />
                      <button
                        onClick={handleSaveBuild}
                        className="bg-[#38BDF8] text-slate-950 font-bold px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                      >
                        Save Build
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {BUILDER_SLOTS.map((slot) => {
                      const slotOptions = products.filter((p) => p.Category === slot);
                      const current = chosen[slot];
                      return (
                        <div
                          key={slot}
                          className="bg-[#0F172A] border border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-32">
                            <span className="text-xs font-bold text-[#38BDF8]">{slot}</span>
                            {current && (
                              <p className="text-[11px] text-slate-400">{current.SpecSummary}</p>
                            )}
                          </div>
                          <select
                            value={selectedParts[slot] ?? ""}
                            onChange={(e) =>
                              setSelectedParts({
                                ...selectedParts,
                                [slot]: e.target.value ? Number(e.target.value) : null,
                              })
                            }
                            className="flex-1 bg-[#1E293B] border border-slate-700 rounded-lg px-3 py-2 text-xs"
                          >
                            <option value="">-- Choose {slot} --</option>
                            {slotOptions.map((opt) => (
                              <option key={opt.ProductID} value={opt.ProductID}>
                                {opt.ProductName} (
                                {opt.SocketType || opt.RamType || opt.FormFactor || `${opt.Wattage}W`}
                                ) — {formatPHP(opt.SellingPrice)} [Stock: {opt.StockQty}]
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    disabled={
                      compatibility.selectedList.length === 0 || compatibility.issues.length > 0
                    }
                    onClick={addBuildToCart}
                    className="w-full bg-[#10B981] hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold py-3 rounded-xl text-sm cursor-pointer"
                  >
                    {compatibility.issues.length > 0
                      ? "Resolve Compatibility Issues to Add Build"
                      : "+ Add Complete Compatible Build to Cart"}
                  </button>
                </div>

                {savedBuilds.length > 0 && (
                  <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-5 space-y-2">
                    <h3 className="text-sm font-bold">Your Saved PC Configurations</h3>
                    {savedBuilds.map((b) => (
                      <div
                        key={b.BuildID}
                        className="flex justify-between items-center bg-[#0F172A] px-4 py-2.5 rounded-lg text-xs"
                      >
                        <div>
                          <span className="font-bold">{b.BuildName}</span>
                          <span className="text-slate-400 ml-2">({b.EstimatedWattage}W est.)</span>
                        </div>
                        <span className="font-bold text-[#10B981]">{formatPHP(b.TotalPrice)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {tab === "browse" && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {["All", ...BUILDER_SLOTS].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setBrowseCat(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        browseCat === cat
                          ? "bg-[#10B981] text-slate-950"
                          : "bg-[#1E293B] text-slate-300"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {products
                    .filter((p) => browseCat === "All" || p.Category === browseCat)
                    .map((p) => (
                      <div
                        key={p.ProductID}
                        className="bg-[#1E293B] border border-slate-800 rounded-xl p-5 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex justify-between text-xs">
                            <span className="text-[#38BDF8] font-bold">{p.Category}</span>
                            <span className="text-slate-400">Stock: {p.StockQty}</span>
                          </div>
                          <h3 className="font-bold text-sm mt-2">{p.ProductName}</h3>
                          <p className="text-xs text-slate-400 mt-1">{p.SpecSummary}</p>
                        </div>
                        <div className="mt-4 pt-3 border-t border-slate-700 flex items-center justify-between gap-2">
                          <span className="font-bold text-[#10B981]">
                            {formatPHP(p.SellingPrice)}
                          </span>
                          <div className="flex gap-2">
                            <button
                              onClick={() =>
                                setWishlist((prev) =>
                                  prev.includes(p.ProductID)
                                    ? prev.filter((id) => id !== p.ProductID)
                                    : [...prev, p.ProductID]
                                )
                              }
                              className="bg-[#0F172A] px-2.5 py-1.5 rounded-lg text-xs cursor-pointer"
                            >
                              {wishlist.includes(p.ProductID) ? "❤️" : "🤍"}
                            </button>
                            <button
                              disabled={p.StockQty <= 0}
                              onClick={() =>
                                setCart((prev) => [...prev, { product: p, quantity: 1 }])
                              }
                              className="bg-[#10B981] text-slate-950 font-bold px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                            >
                              + Cart
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {tab === "wishlist" && (
              <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-6 space-y-3">
                <h2 className="text-base font-bold">Saved Hardware Wishlist</h2>
                {wishlist.length === 0 ? (
                  <p className="text-xs text-slate-400">No items in wishlist yet.</p>
                ) : (
                  products
                    .filter((p) => wishlist.includes(p.ProductID))
                    .map((p) => (
                      <div
                        key={p.ProductID}
                        className="flex justify-between items-center bg-[#0F172A] p-3.5 rounded-lg text-xs"
                      >
                        <div>
                          <p className="font-bold">{p.ProductName}</p>
                          <p className="text-slate-400">{p.SpecSummary}</p>
                        </div>
                        <button
                          onClick={() => setCart((prev) => [...prev, { product: p, quantity: 1 }])}
                          className="bg-[#10B981] text-slate-950 font-bold px-3 py-1.5 rounded cursor-pointer"
                        >
                          Move to Cart
                        </button>
                      </div>
                    ))
                )}
              </div>
            )}

            {tab === "orders" && (
              <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-6 overflow-x-auto">
                <h2 className="text-base font-bold mb-3">
                  My Orders — Payment & Fulfillment Tracking
                </h2>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-700 text-slate-400 uppercase">
                      <th className="py-2 pr-2">Order #</th>
                      <th className="py-2 pr-2">Component</th>
                      <th className="py-2 pr-2">Payment Method</th>
                      <th className="py-2 pr-2">Payment Status</th>
                      <th className="py-2 pr-2">Order Status</th>
                      <th className="py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {orders.map((o) => (
                      <tr key={o.RevenueID}>
                        <td className="py-2.5 pr-2 font-mono text-[#10B981] font-bold">
                          {o.OrderNumber}
                        </td>
                        <td className="py-2.5 pr-2">
                          {o.ProductName} (x{o.QuantitySold})
                        </td>
                        <td className="py-2.5 pr-2">
                          <p>{o.PaymentMethod}</p>
                          {o.PaymentGatewayRef && (
                            <p className="text-[10px] font-mono text-slate-400">
                              {o.PaymentGatewayRef}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 pr-2">
                          <span
                            className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${paymentBadgeClass(
                              o.PaymentStatus
                            )}`}
                          >
                            {o.PaymentStatus}
                          </span>
                        </td>
                        <td className="py-2.5 pr-2">
                          <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-semibold">
                            {o.OrderStatus}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-bold">{formatPHP(o.NetRevenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 bg-[#1E293B] border border-slate-800 rounded-xl p-6 h-fit space-y-4">
            <h2 className="text-base font-bold">🛒 Shopping Cart ({cart.length})</h2>
            {cart.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center border border-dashed border-slate-700 rounded-lg">
                Your cart is empty. Assemble a PC or browse parts to add items.
              </p>
            ) : (
              <div className="space-y-2.5">
                {cart.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between items-center bg-[#0F172A] p-3 rounded-lg text-xs"
                  >
                    <div>
                      <p className="font-semibold">{item.product.ProductName}</p>
                      <p className="text-slate-400">
                        {item.quantity} × {formatPHP(item.product.SellingPrice)}
                      </p>
                    </div>
                    <button
                      onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-rose-400 font-bold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-slate-700 pt-3 space-y-1 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Subtotal</span>
                <span>{formatPHP(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>VAT (12%)</span>
                <span>{formatPHP(cartSubtotal * 0.12)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm pt-2 border-t border-slate-700">
                <span>Total Payable</span>
                <span className="text-[#10B981]">{formatPHP(cartTotal)}</span>
              </div>
            </div>

            <button
              disabled={cart.length === 0}
              onClick={() => {
                setCheckoutStep("shipping_payment");
                setCheckoutOpen(true);
              }}
              className="w-full bg-[#10B981] hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold py-3 rounded-xl text-xs cursor-pointer"
            >
              Proceed to Online Checkout →
            </button>
          </div>
        </div>
      </div>

      <CheckoutModal
        open={checkoutOpen}
        step={checkoutStep}
        shippingAddress={shippingAddress}
        setShippingAddress={setShippingAddress}
        contactPhone={contactPhone}
        setContactPhone={setContactPhone}
        selectedPaymentMethod={selectedPaymentMethod}
        setSelectedPaymentMethod={setSelectedPaymentMethod}
        cartTotal={cartTotal}
        loading={checkoutLoading}
        activeIntent={activeIntent}
        onClose={() => setCheckoutOpen(false)}
        onSubmitOrder={handleCreatePendingOrder}
        onGatewayOutcome={handleGatewayOutcome}
        onDoneReceipt={() => {
          setCheckoutOpen(false);
          setTab("orders");
        }}
      />
    </div>
  );
}