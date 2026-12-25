import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { api, formatCurrency, formatDate, getErrorMessage } from '../../lib/api';
import { Order, User } from '../../lib/types';
import { useStore } from '../../context/StoreContext';

interface AnalyticsPayload {
  stats: {
    totalProducts: number;
    totalCategories: number;
    totalCustomers: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    unreadInquiries: number;
    totalSales: number;
  };
  lowStockThreshold: number;
  lowStockProducts: { id: string; name: string; sku: string; stock: number; categoryName: string }[];
  recentOrders: Order[];
  latestCustomers: User[];
  salesOverTime: { label: string; sales: number; orders: number }[];
  ordersByStatus: { status: string; count: number }[];
  categoryDistribution: { name: string; count: number }[];
}

export function AdminOverview() {
  const { settings } = useStore();
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/admin/analytics')
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white border border-[#E6DDD1] rounded-lg" />
          ))}
        </div>
        <div className="h-72 bg-white border border-[#E6DDD1] rounded-lg" />
      </div>
    );
  }

  if (!data) {
    return (
      <p className="text-sm text-[#A63D2A] bg-[#FDF4F2] border border-[#E7C2B9] rounded-md px-4 py-3">
        {error || 'Unable to load studio analytics.'}
      </p>
    );
  }

  const statCards = [
    { label: 'Completed Sales', value: formatCurrency(data.stats.totalSales, settings.currency) },
    { label: 'Total Orders', value: String(data.stats.totalOrders) },
    { label: 'Pending Orders', value: String(data.stats.pendingOrders) },
    { label: 'Completed Orders', value: String(data.stats.completedOrders) },
    { label: 'Total Products', value: String(data.stats.totalProducts) },
    { label: 'Categories', value: String(data.stats.totalCategories) },
    { label: 'Customers', value: String(data.stats.totalCustomers) },
    { label: 'Unread Inquiries', value: String(data.stats.unreadInquiries) },
  ];

  return (
    <div className="space-y-8 animate-soft-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#292521]">Studio Overview</h1>
          <p className="text-sm text-[#82776D] mt-1">
            Live metrics aggregated from database orders, inventory, customers, and inquiries.
          </p>
        </div>
        <Link
          to="/admin/products"
          className="px-4 py-2 rounded-md bg-[#A65D43] text-white text-xs font-medium hover:bg-[#8C4B34] whitespace-nowrap self-start sm:self-auto"
        >
          Manage Products
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div key={card.label} className="bg-white border border-[#E6DDD1] rounded-lg p-5">
            <p className="text-xs text-[#82776D]">{card.label}</p>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-[#292521] mt-2 tabular-nums">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E6DDD1] rounded-lg p-6">
          <h2 className="font-display text-lg font-semibold text-[#292521] mb-1">Sales Overview</h2>
          <p className="text-xs text-[#82776D] mb-5">Weekly non-cancelled order value over the last 6 weeks</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.salesOverTime} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#A65D43" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#A65D43" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE9E1" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#82776D' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#82776D' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E6DDD1',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#A65D43"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#salesFill)"
                  name={`Sales (${settings.currency})`}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E6DDD1] rounded-lg p-6">
          <h2 className="font-display text-lg font-semibold text-[#292521] mb-1">Products by Category</h2>
          <p className="text-xs text-[#82776D] mb-5">Catalog distribution across studio crafts</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.categoryDistribution} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE9E1" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#82776D' }} axisLine={false} tickLine={false} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={120}
                  tick={{ fontSize: 11, fill: '#292521' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E6DDD1',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" fill="#D8B99A" radius={[0, 4, 4, 0]} name="Products" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Orders by Status Bar */}
      <div className="bg-white border border-[#E6DDD1] rounded-lg p-6">
        <h2 className="font-display text-lg font-semibold text-[#292521] mb-4">Orders by Status</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {data.ordersByStatus.map((row) => (
            <div key={row.status} className="p-3.5 rounded-md bg-[#FAF7F2] border border-[#EFE9E1]">
              <p className="text-xs text-[#82776D]">{row.status}</p>
              <p className="text-xl font-semibold text-[#292521] mt-1 tabular-nums">{row.count}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Tables Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E6DDD1] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6DDD1] flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#292521]">Recent Orders</h2>
            <Link to="/admin/orders" className="text-xs font-medium text-[#A65D43] hover:underline">
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF7F2] text-xs text-[#82776D]">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Order</th>
                  <th className="py-2.5 px-4 font-medium">Customer</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE1]">
                {data.recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#FAF7F2]">
                    <td className="py-3 px-4 font-mono text-xs font-medium whitespace-nowrap">
                      {order.orderNumber}
                    </td>
                    <td className="py-3 px-4 text-[#292521] whitespace-nowrap">{order.customerDetails.name}</td>
                    <td className="py-3 px-4 text-xs text-[#665C52] whitespace-nowrap">{order.orderStatus}</td>
                    <td className="py-3 px-4 text-right font-medium tabular-nums whitespace-nowrap">
                      {formatCurrency(order.totalAmount, settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E6DDD1] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E6DDD1] flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#292521]">Low-Stock Items</h2>
              <Link to="/admin/inventory" className="text-xs font-medium text-[#A65D43] hover:underline">
                Restock
              </Link>
            </div>
            <div className="divide-y divide-[#F0EAE1]">
              {data.lowStockProducts.length === 0 ? (
                <p className="p-5 text-sm text-[#82776D]">All products are above threshold ({data.lowStockThreshold}).</p>
              ) : (
                data.lowStockProducts.map((item) => (
                  <div key={item.id} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-[#292521] truncate">{item.name}</p>
                      <p className="text-xs text-[#82776D]">{item.sku || item.categoryName}</p>
                    </div>
                    <span
                      className={`text-xs font-semibold tabular-nums shrink-0 ${
                        item.stock === 0 ? 'text-[#A63D2A]' : 'text-[#A65D43]'
                      }`}
                    >
                      {item.stock === 0 ? 'Out of stock' : `${item.stock} left`}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E6DDD1] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E6DDD1] flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#292521]">Latest Customers</h2>
              <Link to="/admin/customers" className="text-xs font-medium text-[#A65D43] hover:underline">
                View all
              </Link>
            </div>
            <div className="divide-y divide-[#F0EAE1]">
              {data.latestCustomers.map((c) => (
                <div key={c.id} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-[#292521] truncate">{c.name}</p>
                    <p className="text-xs text-[#82776D] truncate">{c.email}</p>
                  </div>
                  <span className="text-xs text-[#82776D] tabular-nums shrink-0">{formatDate(c.createdAt)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
