"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import type { Customer } from "@/types";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";

export default function CustomersPage() {
  const { showToast } = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  // Selected customer for history modal
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const loadCustomers = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.getCustomers();
      setCustomers(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Load failed";
      showToast("Failed to load customer profiles", "error", msg);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const filteredCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.phone.includes(searchQuery),
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text-primary)]">
            Customer Directory
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-1">
            View customer profiles, order history, and contact details
          </p>
        </div>
        <div className="w-full sm:w-64">
          <input
            type="text"
            className="input-field text-xs py-2.5 px-3"
            placeholder="Search by name or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Directory Table */}
      <div className="glass-card p-6">
        {loading ? (
          <div className="space-y-3 py-8">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 bg-[var(--color-surface)] animate-pulse rounded-xl" />
            ))}
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="text-center py-16 text-[var(--color-text-muted)] text-xs">
            No customer profiles found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="text-[11px] uppercase text-[var(--color-text-muted)] border-b border-[var(--color-border)]">
                <tr>
                  <th className="py-3 px-4">Customer Name</th>
                  <th className="py-3 px-4">Phone Number</th>
                  <th className="py-3 px-4">Default Address</th>
                  <th className="py-3 px-4">Total Orders</th>
                  <th className="py-3 px-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]/50">
                {filteredCustomers.map((cust) => (
                  <tr key={cust.id} className="hover:bg-[var(--color-surface-card)] transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-[var(--color-text-primary)]">
                      {cust.name}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[var(--color-primary-400)]">
                      {cust.phone}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[var(--color-text-muted)] max-w-xs truncate">
                      {cust.address || "N/A"}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-[var(--color-primary-500)]/15 text-[var(--color-primary-400)] border border-[var(--color-primary-500)]/30">
                        {cust.orders?.length || 0} Orders
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => setSelectedCustomer(cust)}
                        className="btn-secondary text-[11px] py-1.5 px-3 flex items-center gap-1"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        History
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Customer Order History Modal */}
      <Modal
        isOpen={!!selectedCustomer}
        onClose={() => setSelectedCustomer(null)}
        title={`Order History — ${selectedCustomer?.name}`}
      >
        {selectedCustomer && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] flex justify-between">
              <div>
                <span className="text-[var(--color-text-muted)] block">Phone Number</span>
                <span className="font-mono font-bold text-[var(--color-primary-400)]">{selectedCustomer.phone}</span>
              </div>
              <div>
                <span className="text-[var(--color-text-muted)] block">Total Orders</span>
                <span className="font-bold text-[var(--color-text-primary)]">{selectedCustomer.orders?.length || 0}</span>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-bold text-xs uppercase text-[var(--color-text-muted)]">Order History Records</h4>
              {selectedCustomer.orders?.length === 0 ? (
                <p className="text-center py-6 text-[var(--color-text-muted)]">No past orders recorded for this customer.</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {selectedCustomer.orders?.map((ord) => (
                    <div key={ord.id} className="p-3 rounded-xl bg-[var(--color-surface-card)] border border-[var(--color-border)] flex justify-between items-center">
                      <div>
                        <span className="font-mono font-bold text-[var(--color-primary-400)] block">{ord.orderNumber}</span>
                        <span className="text-[10px] text-[var(--color-text-muted)]">
                          {new Date(ord.createdAt).toLocaleDateString()} • {ord.orderType}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-[var(--color-success)] block">Rs. {Number(ord.total).toLocaleString()}</span>
                        <span className={`badge badge-${ord.status.toLowerCase()}`}>{ord.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button onClick={() => setSelectedCustomer(null)} className="btn-primary text-xs px-6 py-2">
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
