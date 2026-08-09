"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import type { Order, OrderStatus } from "@/types";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";

const ORDER_STATUSES: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
  "CANCELLED",
];

export default function OrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  // Selected Order for Receipt Drawer
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      const statusParam = selectedStatus !== "all" ? (selectedStatus as OrderStatus) : undefined;
      const data = await api.getOrders(statusParam);
      setOrders(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Load failed";
      showToast("Failed to load orders", "error", msg);
    } finally {
      setLoading(false);
    }
  }, [selectedStatus, showToast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    const handleRefresh = () => loadOrders();
    window.addEventListener("refresh-admin-orders", handleRefresh);
    return () => window.removeEventListener("refresh-admin-orders", handleRefresh);
  }, [loadOrders]);

  const handleUpdateStatus = async (orderId: string, newStatus: OrderStatus) => {
    try {
      setUpdatingId(orderId);
      const updated = await api.updateOrderStatus(orderId, newStatus);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(updated);
      }
      showToast(`Order status updated to ${newStatus}`, "success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Update failed";
      showToast("Failed to update order status", "error", msg);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text-primary)]">
            Orders Management
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-1">
            Track customer orders, manage status lifecycle, and view itemized receipts
          </p>
        </div>
        <button onClick={loadOrders} className="btn-secondary text-xs py-2.5 px-4 flex items-center gap-2 self-start sm:self-auto">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
          </svg>
          Refresh Orders
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="glass-card p-4 flex gap-2 overflow-x-auto">
        <button
          onClick={() => setSelectedStatus("all")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
            selectedStatus === "all"
              ? "bg-[var(--color-primary-500)] text-black shadow-lg"
              : "bg-[var(--color-surface)] text-[var(--color-text-secondary)] border border-[var(--color-border)] hover:bg-[var(--color-surface-card)]"
          }`}
        >
          All Orders
        </button>
        {ORDER_STATUSES.map((status) => (
          <button
            key={status}
            onClick={() => setSelectedStatus(status)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              selectedStatus === status
                ? "bg-[var(--color-primary-500)] text-black shadow-lg"
                : "bg-[var(--color-surface)] text-[var(--color-text-secondary)] border border-[var(--color-border)] hover:bg-[var(--color-surface-card)]"
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Orders Table */}
      <div className="glass-card p-6">
        {loading ? (
          <div className="space-y-3 py-8">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-14 bg-[var(--color-surface)] animate-pulse rounded-xl" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-16 text-[var(--color-text-muted)] text-xs">
            No orders found matching status &apos;{selectedStatus}&apos;.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="text-[11px] uppercase text-[var(--color-text-muted)] border-b border-[var(--color-border)]">
                <tr>
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Subtotal / Fee</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]/50">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-[var(--color-surface-card)] transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-[var(--color-primary-400)]">
                      {order.orderNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-semibold block">{order.customer?.name || "Customer"}</span>
                      <span className="text-[11px] text-[var(--color-text-muted)] font-mono block">
                        {order.customer?.phone}
                      </span>
                      {order.deliveryAddress && (
                        <span className="text-[10px] text-[var(--color-text-secondary)] block truncate max-w-[180px]">
                          {order.deliveryAddress}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                          order.orderType === "DELIVERY"
                            ? "bg-[var(--color-primary-500)]/15 text-[var(--color-primary-400)] border border-[var(--color-primary-500)]/30"
                            : "bg-[var(--color-accent-500)]/15 text-[var(--color-accent-400)] border border-[var(--color-accent-500)]/30"
                        }`}
                      >
                        {order.orderType}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[var(--color-text-muted)]">
                      Rs. {Number(order.subtotal).toLocaleString()} + Fee Rs. {Number(order.deliveryFee).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[var(--color-success)] text-sm">
                      Rs. {Number(order.total).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        className={`input-field text-xs py-1 px-2.5 font-semibold ${
                          order.status === "COMPLETED"
                            ? "text-green-400 border-green-500/30"
                            : order.status === "PENDING"
                            ? "text-amber-400 border-amber-500/30"
                            : "text-[var(--color-primary-400)]"
                        }`}
                        value={order.status}
                        disabled={updatingId === order.id}
                        onChange={(e) => handleUpdateStatus(order.id, e.target.value as OrderStatus)}
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => setSelectedOrder(order)}
                        className="btn-secondary text-[11px] py-1.5 px-3 flex items-center gap-1"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                        </svg>
                        Receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Itemized Order Receipt Modal */}
      <Modal
        isOpen={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        title={`Itemized Order Receipt — ${selectedOrder?.orderNumber}`}
      >
        {selectedOrder && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-[var(--color-text-muted)]">Customer:</span>
                <span className="font-bold text-[var(--color-text-primary)]">{selectedOrder.customer?.name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[var(--color-text-muted)]">Phone:</span>
                <span className="font-mono text-[var(--color-text-primary)]">{selectedOrder.customer?.phone}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[var(--color-text-muted)]">Type:</span>
                <span className="font-bold uppercase text-[var(--color-primary-400)]">{selectedOrder.orderType}</span>
              </div>
              {selectedOrder.deliveryAddress && (
                <div className="flex justify-between items-start gap-4">
                  <span className="text-[var(--color-text-muted)]">Delivery Address:</span>
                  <span className="font-medium text-right text-[var(--color-text-primary)]">{selectedOrder.deliveryAddress}</span>
                </div>
              )}
            </div>

            {/* Items Breakdown */}
            <div className="space-y-2">
              <h4 className="font-bold text-xs uppercase text-[var(--color-text-muted)]">Ordered Items (Price Snapshot)</h4>
              <div className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)] overflow-hidden">
                {selectedOrder.items?.map((item) => (
                  <div key={item.id} className="p-3 bg-[var(--color-surface-card)] flex justify-between items-center">
                    <div>
                      <span className="font-bold block text-[var(--color-text-primary)]">{item.name}</span>
                      <span className="text-[11px] text-[var(--color-text-muted)]">
                        {item.quantity} x Rs. {Number(item.price).toLocaleString()}
                      </span>
                    </div>
                    <span className="font-bold text-[var(--color-text-primary)]">
                      Rs. {Number(item.subtotal).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Price Calculations */}
            <div className="p-4 rounded-xl bg-[var(--color-surface-elevated)] border border-[var(--color-border)] space-y-1.5">
              <div className="flex justify-between text-[var(--color-text-muted)]">
                <span>Subtotal</span>
                <span>Rs. {Number(selectedOrder.subtotal).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[var(--color-text-muted)]">
                <span>Delivery Fee</span>
                <span>Rs. {Number(selectedOrder.deliveryFee).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm font-extrabold text-[var(--color-success)] pt-2 border-t border-[var(--color-border)]">
                <span>Total Amount</span>
                <span>Rs. {Number(selectedOrder.total).toLocaleString()}</span>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setSelectedOrder(null)} className="btn-primary text-xs px-6 py-2">
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
