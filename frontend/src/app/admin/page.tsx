"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, TodayOverview, PopularItem } from "@/lib/api";
import type { Order } from "@/types";
import { useToast } from "@/components/ui/Toast";

export default function DashboardPage() {
  const { showToast } = useToast();
  const [overview, setOverview] = useState<TodayOverview | null>(null);
  const [popularItems, setPopularItems] = useState<PopularItem[]>([]);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        setLoading(true);
        const [overviewData, popularData, ordersData] = await Promise.all([
          api.getTodayOverview().catch(() => null),
          api.getPopularItems(5).catch(() => []),
          api.getOrders().catch(() => []),
        ]);

        setOverview(overviewData);
        setPopularItems(popularData);
        setRecentOrders(ordersData.slice(0, 5));
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Dashboard load error";
        showToast("Error loading dashboard data", "error", msg);
      } finally {
        setLoading(false);
      }
    }
    loadDashboardData();
  }, [showToast]);

  const statCards = [
    {
      label: "Today's Revenue",
      value: overview ? `Rs. ${overview.todayRevenue.toLocaleString()}` : "Rs. 0",
      color: "var(--color-success)",
      badge: "Authoritative DB",
      icon: (
        <svg className="w-6 h-6 text-[var(--color-success)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      label: "Today's Orders",
      value: overview ? overview.todayOrders : 0,
      color: "var(--color-primary-400)",
      badge: "Total Placed",
      icon: (
        <svg className="w-6 h-6 text-[var(--color-primary-400)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
        </svg>
      ),
    },
    {
      label: "Pending Orders",
      value: overview ? overview.pendingOrders : 0,
      color: "var(--color-warning)",
      badge: "Action Queue",
      icon: (
        <svg className="w-6 h-6 text-[var(--color-warning)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      label: "Completed Orders",
      value: overview ? overview.completedOrdersToday : 0,
      color: "var(--color-accent-400)",
      badge: "Fulfilling",
      icon: (
        <svg className="w-6 h-6 text-[var(--color-accent-400)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text-primary)]">
            Admin Dashboard Overview
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-1">
            Real-time financial metrics, recent customer orders, and sales activity
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/voice" className="btn-accent text-xs py-2.5 px-4 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
            Launch AI Voice Studio
          </Link>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map((stat) => (
          <div key={stat.label} className="card-hover-effect glass-card p-5 relative overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
                {stat.label}
              </span>
              <div className="p-2 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                {stat.icon}
              </div>
            </div>
            {loading ? (
              <div className="h-8 w-24 bg-[var(--color-border)] animate-pulse rounded" />
            ) : (
              <p className="text-3xl font-extrabold tracking-tight" style={{ color: stat.color }}>
                {stat.value}
              </p>
            )}
            <div className="mt-3 pt-3 border-t border-[var(--color-border)]/50 flex justify-between items-center text-xs">
              <span className="text-[var(--color-text-muted)] font-medium">{stat.badge}</span>
              <span className="text-[var(--color-primary-400)] font-semibold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary-400)] animate-ping" />
                Live Sync
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Split Cards: Delivery vs Pickup & Popular Items */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Order Types Split */}
        <div className="glass-card p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-[var(--color-text-primary)] mb-1">
              Fulfillment Distribution
            </h3>
            <p className="text-xs text-[var(--color-text-muted)] mb-6">
              Delivery vs Pickup order breakdown
            </p>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1.5 font-semibold">
                  <span className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[var(--color-primary-400)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0C2.678 5.582 2.25 6.062 2.25 6.63v7.62" />
                    </svg>
                    Delivery
                  </span>
                  <span className="text-[var(--color-primary-400)]">
                    {overview?.orderTypes.delivery || 0} orders
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[var(--color-surface)] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[var(--color-primary-500)] to-[var(--color-primary-400)] transition-all duration-500"
                    style={{
                      width: `${
                        overview?.todayOrders
                          ? Math.round((overview.orderTypes.delivery / overview.todayOrders) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5 font-semibold">
                  <span className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[var(--color-accent-400)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                    </svg>
                    Pickup
                  </span>
                  <span className="text-[var(--color-accent-400)]">
                    {overview?.orderTypes.pickup || 0} orders
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[var(--color-surface)] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[var(--color-accent-600)] to-[var(--color-accent-400)] transition-all duration-500"
                    style={{
                      width: `${
                        overview?.todayOrders
                          ? Math.round((overview.orderTypes.pickup / overview.todayOrders) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[var(--color-border)] text-[11px] text-[var(--color-text-muted)]">
            Business Rule: Delivery orders incur Rs. 100 fee; Pickup orders incur Rs. 0 fee.
          </div>
        </div>

        {/* Popular Items */}
        <div className="lg:col-span-2 glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[var(--color-text-primary)]">
                Popular Menu Dishes
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                Highest selling items by sales volume
              </p>
            </div>
            <Link
              href="/admin/reports"
              className="text-xs text-[var(--color-primary-400)] hover:underline font-semibold flex items-center gap-1"
            >
              Full Report →
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3 py-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-[var(--color-surface)] animate-pulse rounded-xl" />
              ))}
            </div>
          ) : popularItems.length === 0 ? (
            <div className="text-center py-10 text-[var(--color-text-muted)] text-xs">
              No sales data recorded yet. Place an order to calculate statistics.
            </div>
          ) : (
            <div className="space-y-3">
              {popularItems.map((item, idx) => (
                <div
                  key={item.menuItemId}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--color-surface)]/60 border border-[var(--color-border)] hover:border-[var(--color-primary-500)]/30 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[var(--color-primary-500)]/20 text-[var(--color-primary-400)] flex items-center justify-center text-xs font-bold">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-xs sm:text-sm text-[var(--color-text-primary)]">
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm">
                    <span className="text-[var(--color-text-muted)] font-medium">
                      {item.totalQuantity} sold
                    </span>
                    <span className="font-bold text-[var(--color-success)]">
                      Rs. {item.totalRevenue.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders Table */}
      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-bold text-[var(--color-text-primary)]">
              Recent Customer Orders
            </h3>
            <p className="text-xs text-[var(--color-text-muted)]">
              Live feed of customer orders created via Web or AI Voice Studio
            </p>
          </div>
          <Link href="/admin/orders" className="btn-secondary text-xs py-2 px-4">
            View All Orders
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3 py-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 bg-[var(--color-surface)] animate-pulse rounded-xl" />
            ))}
          </div>
        ) : recentOrders.length === 0 ? (
          <div className="text-center py-12 text-[var(--color-text-muted)] text-xs">
            No orders created yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="text-[11px] uppercase text-[var(--color-text-muted)] border-b border-[var(--color-border)]">
                <tr>
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]/50">
                {recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-[var(--color-surface-card)] transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-[var(--color-primary-400)]">
                      {order.orderNumber}
                    </td>
                    <td className="py-3.5 px-4 font-medium">
                      {order.customer?.name || "Customer"}
                      <span className="block text-[11px] text-[var(--color-text-muted)] font-mono">
                        {order.customer?.phone}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                        order.orderType === "DELIVERY"
                          ? "bg-[var(--color-primary-500)]/15 text-[var(--color-primary-400)] border border-[var(--color-primary-500)]/30"
                          : "bg-[var(--color-accent-500)]/15 text-[var(--color-accent-400)] border border-[var(--color-accent-500)]/30"
                      }`}>
                        {order.orderType}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[var(--color-text-primary)]">
                      Rs. {Number(order.total).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`badge badge-${order.status.toLowerCase()}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[var(--color-text-muted)]">
                      {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
