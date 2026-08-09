"use client";

import { useEffect, useState, useCallback } from "react";
import { api, DailyTotal, PopularItem } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";

export default function ReportsPage() {
  const { showToast } = useToast();
  const [dailyTotals, setDailyTotals] = useState<DailyTotal[]>([]);
  const [popularItems, setPopularItems] = useState<PopularItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    try {
      setLoading(true);
      const [dailyData, popularData] = await Promise.all([
        api.getDailyTotals(7).catch(() => []),
        api.getPopularItems(10).catch(() => []),
      ]);
      setDailyTotals(dailyData);
      setPopularItems(popularData);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Load failed";
      showToast("Failed to load reports", "error", msg);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const maxDailyRevenue = Math.max(...dailyTotals.map((d) => d.totalRevenue), 1);
  const totalPeriodRevenue = dailyTotals.reduce((sum, d) => sum + d.totalRevenue, 0);
  const totalPeriodOrders = dailyTotals.reduce((sum, d) => sum + d.totalOrders, 0);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text-primary)]">
            Sales Analytics & Reports
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-1">
            Authoritative revenue breakdown, 7-day sales trends, and top dish rankings
          </p>
        </div>
        <button onClick={loadReports} className="btn-secondary text-xs py-2.5 px-4 flex items-center gap-2 self-start sm:self-auto">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
          </svg>
          Refresh Analytics
        </button>
      </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="glass-card p-5">
          <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider block mb-2">
            7-Day Cumulative Revenue
          </span>
          <p className="text-3xl font-extrabold text-[var(--color-success)]">
            Rs. {totalPeriodRevenue.toLocaleString()}
          </p>
          <span className="text-[11px] text-[var(--color-text-muted)] mt-2 block">
            Calculated from completed PostgreSQL orders
          </span>
        </div>

        <div className="glass-card p-5">
          <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider block mb-2">
            7-Day Total Orders
          </span>
          <p className="text-3xl font-extrabold text-[var(--color-primary-400)]">
            {totalPeriodOrders}
          </p>
          <span className="text-[11px] text-[var(--color-text-muted)] mt-2 block">
            Delivery & Pickup orders combined
          </span>
        </div>

        <div className="glass-card p-5">
          <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider block mb-2">
            Average Order Value
          </span>
          <p className="text-3xl font-extrabold text-[var(--color-accent-400)]">
            Rs. {totalPeriodOrders > 0 ? Math.round(totalPeriodRevenue / totalPeriodOrders).toLocaleString() : 0}
          </p>
          <span className="text-[11px] text-[var(--color-text-muted)] mt-2 block">
            Per customer transaction
          </span>
        </div>
      </div>

      {/* 7-Day Daily Revenue Trend Chart */}
      <div className="glass-card p-6">
        <h3 className="text-base font-bold text-[var(--color-text-primary)] mb-1">
          7-Day Daily Revenue Trend
        </h3>
        <p className="text-xs text-[var(--color-text-muted)] mb-6">
          Daily sales volume breakdown in Pakistani Rupees (PKR)
        </p>

        {loading ? (
          <div className="h-48 bg-[var(--color-surface)] animate-pulse rounded-xl" />
        ) : dailyTotals.length === 0 ? (
          <div className="text-center py-12 text-[var(--color-text-muted)] text-xs">
            No sales data available for the last 7 days.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="h-48 flex items-end justify-between gap-2 sm:gap-4 pt-6 border-b border-[var(--color-border)] pb-2 px-2">
              {dailyTotals.map((d) => {
                const heightPercent = Math.max(Math.round((d.totalRevenue / maxDailyRevenue) * 100), 8);
                return (
                  <div key={d.date} className="flex-1 flex flex-col items-center gap-2 group">
                    <span className="text-[10px] font-bold text-[var(--color-success)] opacity-0 group-hover:opacity-100 transition-opacity">
                      Rs. {d.totalRevenue.toLocaleString()}
                    </span>
                    <div
                      className="w-full max-w-[40px] bg-gradient-to-t from-[var(--color-primary-600)] to-[var(--color-primary-400)] rounded-t-lg transition-all duration-500 group-hover:brightness-125"
                      style={{ height: `${heightPercent}%` }}
                    />
                    <span className="text-[10px] font-mono text-[var(--color-text-muted)] truncate max-w-[50px]">
                      {d.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Top 10 Popular Dishes Table */}
      <div className="glass-card p-6">
        <h3 className="text-base font-bold text-[var(--color-text-primary)] mb-1">
          Top 10 Popular Menu Dishes
        </h3>
        <p className="text-xs text-[var(--color-text-muted)] mb-5">
          Ranked by overall order frequency and revenue contribution
        </p>

        {loading ? (
          <div className="space-y-3 py-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-[var(--color-surface)] animate-pulse rounded-xl" />
            ))}
          </div>
        ) : popularItems.length === 0 ? (
          <div className="text-center py-12 text-[var(--color-text-muted)] text-xs">
            No popular dish records calculated yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="text-[11px] uppercase text-[var(--color-text-muted)] border-b border-[var(--color-border)]">
                <tr>
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Dish Name</th>
                  <th className="py-3 px-4">Total Quantity Sold</th>
                  <th className="py-3 px-4">Total Generated Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]/50">
                {popularItems.map((item, idx) => (
                  <tr key={item.menuItemId} className="hover:bg-[var(--color-surface-card)] transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-[var(--color-primary-400)]">
                      #{idx + 1}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[var(--color-text-primary)]">
                      {item.name}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[var(--color-text-secondary)]">
                      {item.totalQuantity} units
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[var(--color-success)]">
                      Rs. {item.totalRevenue.toLocaleString()}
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
