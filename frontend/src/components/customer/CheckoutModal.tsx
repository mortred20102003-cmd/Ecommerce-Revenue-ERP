"use client";

import React from "react";
import { formatPHP, paymentBadgeClass, PAYMENT_OPTIONS } from "@/lib/formatters";

export interface ActivePaymentIntent {
  orderNumber: string;
  gatewayProvider: string;
  paymentMethod: string;
  gatewayRef: string;
  totalAmount: number;
  orderStatus: string;
  paymentStatus: string;
  itemsSnapshot: { name: string; qty: number; price: number }[];
}

interface CheckoutModalProps {
  open: boolean;
  step: "shipping_payment" | "gateway_sandbox" | "receipt";
  shippingAddress: string;
  setShippingAddress: (val: string) => void;
  contactPhone: string;
  setContactPhone: (val: string) => void;
  selectedPaymentMethod: string;
  setSelectedPaymentMethod: (val: string) => void;
  cartTotal: number;
  loading: boolean;
  activeIntent: ActivePaymentIntent | null;
  onClose: () => void;
  onSubmitOrder: (e: React.FormEvent) => void;
  onGatewayOutcome: (outcome: "Paid" | "Failed") => void;
  onDoneReceipt: () => void;
}

export default function CheckoutModal({
  open,
  step,
  shippingAddress,
  setShippingAddress,
  contactPhone,
  setContactPhone,
  selectedPaymentMethod,
  setSelectedPaymentMethod,
  cartTotal,
  loading,
  activeIntent,
  onClose,
  onSubmitOrder,
  onGatewayOutcome,
  onDoneReceipt,
}: CheckoutModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#0F172A] border border-slate-700 rounded-2xl max-w-xl w-full p-6 md:p-8 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        {step === "shipping_payment" && (
          <form onSubmit={onSubmitOrder} className="space-y-4">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase text-[#10B981]">
                  Step 1 of 3 • Shipping & Payment Method
                </span>
                <h3 className="text-lg font-bold">PCForge Online Checkout</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs text-slate-300 font-medium">
                  Delivery / Shipping Address
                </label>
                <input
                  type="text"
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="w-full mt-1 bg-[#020617] border border-slate-700 rounded-lg px-3.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-xs text-slate-300 font-medium">
                  Recipient Mobile Number (SMS / Rider Updates)
                </label>
                <input
                  type="text"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full mt-1 bg-[#020617] border border-slate-700 rounded-lg px-3.5 py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs text-slate-300 font-medium">
                Select Payment Method (Philippines Sandbox)
              </label>
              <div className="space-y-2">
                {PAYMENT_OPTIONS.map((opt) => (
                  <button
                    type="button"
                    key={opt.method}
                    onClick={() => setSelectedPaymentMethod(opt.method)}
                    className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                      selectedPaymentMethod === opt.method
                        ? "bg-emerald-500/10 border-[#10B981]"
                        : "bg-[#1E293B]/60 border-slate-800 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-xs">{opt.method}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {opt.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#1E293B] p-3.5 rounded-xl flex justify-between items-center text-xs">
              <span className="text-slate-300">Total Amount Due (incl. 12% VAT):</span>
              <span className="text-base font-bold text-[#10B981]">{formatPHP(cartTotal)}</span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#10B981] hover:bg-emerald-400 text-slate-950 font-bold py-3 rounded-xl text-xs cursor-pointer"
            >
              {loading
                ? "Verifying Stock & Creating Pending Order..."
                : selectedPaymentMethod === "COD"
                ? "Confirm Cash on Delivery Order"
                : `Continue to ${selectedPaymentMethod} Payment Gateway →`}
            </button>
          </form>
        )}

        {step === "gateway_sandbox" && activeIntent && (
          <div className="space-y-5">
            <div className="border-b border-slate-800 pb-3">
              <span className="text-[11px] font-bold uppercase text-[#38BDF8]">
                Step 2 of 3 • {activeIntent.gatewayProvider}
              </span>
              <h3 className="text-lg font-bold mt-0.5">
                Complete {activeIntent.paymentMethod} Payment
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Pending Order <strong>{activeIntent.orderNumber}</strong> created & inventory
                allocated. Simulate the payment provider webhook response below:
              </p>
            </div>

            <div className="bg-[#020617] border border-slate-800 rounded-xl p-5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Merchant:</span>
                <span className="font-semibold">PCForge Hardware Philippines</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Gateway Reference:</span>
                <span className="font-mono text-[#38BDF8]">{activeIntent.gatewayRef}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Current Payment Status:</span>
                <span className="text-amber-300 font-bold">Pending</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-800 text-sm">
                <span className="text-slate-300 font-semibold">Amount to Authorize:</span>
                <span className="font-bold text-[#10B981]">
                  {formatPHP(activeIntent.totalAmount)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                disabled={loading}
                onClick={() => onGatewayOutcome("Paid")}
                className="bg-[#10B981] hover:bg-emerald-400 text-slate-950 font-bold py-3 px-4 rounded-xl text-xs cursor-pointer"
              >
                ✅ Authorize & Confirm Payment (Paid)
              </button>
              <button
                disabled={loading}
                onClick={() => onGatewayOutcome("Failed")}
                className="bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/50 text-rose-300 font-bold py-3 px-4 rounded-xl text-xs cursor-pointer"
              >
                ❌ Simulate Declined / Failed (Restores Stock)
              </button>
            </div>
          </div>
        )}

        {step === "receipt" && activeIntent && (
          <div className="space-y-5">
            <div className="flex justify-between items-start border-b border-slate-800 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase text-[#10B981]">
                  Step 3 of 3 • Electronic Order Receipt
                </span>
                <h3 className="text-lg font-bold">Order {activeIntent.orderNumber}</h3>
              </div>
              <button
                onClick={onClose}
                className="text-slate-400 hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-[#020617] border border-slate-800 rounded-xl p-5 space-y-3 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Payment Status:</span>
                <span
                  className={`px-2.5 py-0.5 rounded border font-bold ${paymentBadgeClass(
                    activeIntent.paymentStatus
                  )}`}
                >
                  {activeIntent.paymentStatus}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Order Fulfillment Status:</span>
                <span className="px-2.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold">
                  {activeIntent.orderStatus}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Payment Method:</span>
                <span className="font-semibold">
                  {activeIntent.paymentMethod} ({activeIntent.gatewayProvider})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Transaction Reference:</span>
                <span className="font-mono text-slate-200">{activeIntent.gatewayRef}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Ship To:</span>
                <span className="text-right max-w-64">{shippingAddress}</span>
              </div>

              <div className="border-t border-slate-800 pt-2 space-y-1">
                {activeIntent.itemsSnapshot.map((it, i) => (
                  <div key={i} className="flex justify-between text-slate-300">
                    <span>
                      {it.name} × {it.qty}
                    </span>
                    <span>{formatPHP(it.price * it.qty)}</span>
                  </div>
                ))}
              </div>

              <div className="flex justify-between pt-2 border-t border-slate-800 text-sm font-bold">
                <span>Total (incl. 12% VAT)</span>
                <span className="text-[#10B981]">{formatPHP(activeIntent.totalAmount)}</span>
              </div>
            </div>

            <button
              onClick={onDoneReceipt}
              className="w-full bg-[#10B981] text-slate-950 font-bold py-2.5 rounded-xl text-xs cursor-pointer"
            >
              Done • View in My Orders
            </button>
          </div>
        )}
      </div>
    </div>
  );
}