import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Package, User as UserIcon, LayoutDashboard, ChevronRight } from 'lucide-react';
import { api, formatCurrency, formatDate, getErrorMessage } from '../lib/api';
import { Order } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { OrderTracker } from '../components/OrderTracker';

type Tab = 'overview' | 'orders' | 'profile';

interface CustomerDashboardPageProps {
  initialTab?: Tab;
}

export function CustomerDashboardPage({ initialTab = 'overview' }: CustomerDashboardPageProps = {}) {
  const { user, logout, updateSession } = useAuth();
  const { settings } = useStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState<Tab>(initialTab);
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setTab(initialTab);
    setSelectedOrder(null);
  }, [initialTab]);

  const [profile, setProfile] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    street: user?.address?.street || '',
    city: user?.address?.city || '',
    postalCode: user?.address?.postalCode || '',
    country: user?.address?.country || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!user) return;
    setProfile({
      name: user.name || '',
      email: user.email || '',
      phone: user.phone || '',
      street: user.address?.street || '',
      city: user.address?.city || '',
      postalCode: user.address?.postalCode || '',
      country: user.address?.country || '',
    });
  }, [user]);

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPassword, setSavingPassword] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/orders/my-orders');
      setOrders(res.data?.orders || []);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.put('/auth/profile', {
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        address: {
          street: profile.street,
          city: profile.city,
          postalCode: profile.postalCode,
          country: profile.country,
        },
      });
      updateSession(res.data.user, res.data.token, res.data.sessionExpiresAt);
      showToast('Profile updated.');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await api.put('/auth/change-password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Password changed successfully.');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    showToast('Signed out.', 'info');
    navigate('/');
  };

  const pendingCount = orders.filter((o) => o.orderStatus === 'Pending').length;
  const completedCount = orders.filter((o) => o.orderStatus === 'Completed').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-soft-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E6DDD1] mb-8">
        <div>
          <p className="text-xs font-medium tracking-wider text-[#A65D43] mb-1">Customer Account</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#292521]">
            Welcome, {user?.name}
          </h1>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#E6DDD1] bg-white text-sm text-[#292521] hover:border-[#A65D43] whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#EFE9E0] rounded-lg w-fit mb-8">
        <button
          type="button"
          onClick={() => {
            setTab('overview');
            setSelectedOrder(null);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            tab === 'overview' ? 'bg-white text-[#292521] shadow-sm' : 'text-[#665C52] hover:text-[#292521]'
          }`}
        >
          <LayoutDashboard className="w-3.5 h-3.5" />
          Overview
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('orders');
            setSelectedOrder(null);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            tab === 'orders' ? 'bg-white text-[#292521] shadow-sm' : 'text-[#665C52] hover:text-[#292521]'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          My Orders
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('profile');
            setSelectedOrder(null);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            tab === 'profile' ? 'bg-white text-[#292521] shadow-sm' : 'text-[#665C52] hover:text-[#292521]'
          }`}
        >
          <UserIcon className="w-3.5 h-3.5" />
          My Profile
        </button>
      </div>

      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="bg-white border border-[#E6DDD1] rounded-lg p-6">
              <p className="text-xs text-[#82776D]">Total Orders</p>
              <p className="font-display text-3xl font-semibold text-[#292521] mt-2 tabular-nums">
                {orders.length}
              </p>
            </div>
            <div className="bg-white border border-[#E6DDD1] rounded-lg p-6">
              <p className="text-xs text-[#82776D]">Pending Orders</p>
              <p className="font-display text-3xl font-semibold text-[#A65D43] mt-2 tabular-nums">
                {pendingCount}
              </p>
            </div>
            <div className="bg-white border border-[#E6DDD1] rounded-lg p-6">
              <p className="text-xs text-[#82776D]">Completed Orders</p>
              <p className="font-display text-3xl font-semibold text-[#292521] mt-2 tabular-nums">
                {completedCount}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E6DDD1] rounded-xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-xl font-semibold text-[#292521]">Recent Orders</h2>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className="text-xs font-medium text-[#A65D43] hover:underline"
              >
                View all
              </button>
            </div>

            {loading ? (
              <p className="text-sm text-[#82776D]">Loading orders...</p>
            ) : orders.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-[#665C52]">You have not placed any orders yet.</p>
                <Link to="/products" className="inline-block px-4 py-2 rounded-md bg-[#A65D43] text-white text-xs font-medium">
                  Explore Handmade Goods
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[#F0EAE1]">
                {orders.slice(0, 5).map((order) => (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => {
                      setSelectedOrder(order);
                      setTab('orders');
                    }}
                    className="w-full py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAF7F2] px-2 -mx-2 rounded-md transition-colors"
                  >
                    <div>
                      <p className="font-mono text-sm font-semibold text-[#292521]">{order.orderNumber}</p>
                      <p className="text-xs text-[#82776D] mt-0.5 tabular-nums">
                        {formatDate(order.createdAt)} · {order.items.length} items · {order.orderStatus}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-[#292521] tabular-nums">
                        {formatCurrency(order.totalAmount, settings.currency)}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#82776D]" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-6">
          {selectedOrder ? (
            <div className="bg-white border border-[#E6DDD1] rounded-xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E6DDD1]">
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(null)}
                    className="text-xs text-[#A65D43] hover:underline mb-1 block"
                  >
                    Back to all orders
                  </button>
                  <h2 className="font-mono text-lg font-semibold text-[#292521]">{selectedOrder.orderNumber}</h2>
                  <p className="text-xs text-[#82776D]">
                    Placed {formatDate(selectedOrder.createdAt)} · {selectedOrder.paymentMethod} ({selectedOrder.paymentStatus})
                  </p>
                </div>
                <p className="text-xl font-semibold text-[#292521] tabular-nums">
                  {formatCurrency(selectedOrder.totalAmount, settings.currency)}
                </p>
              </div>

              <OrderTracker currentStatus={selectedOrder.orderStatus} history={selectedOrder.statusHistory} />

              <div className="divide-y divide-[#F0EAE1] border-y border-[#E6DDD1]">
                {selectedOrder.items.map((item) => (
                  <div key={item.productId} className="py-3 flex justify-between text-sm">
                    <div>
                      <p className="font-medium text-[#292521]">{item.name}</p>
                      <p className="text-xs text-[#82776D] tabular-nums">
                        {item.quantity} × {formatCurrency(item.unitPrice, settings.currency)}
                      </p>
                    </div>
                    <p className="font-medium tabular-nums">
                      {formatCurrency(item.lineTotal, settings.currency)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
                <div>
                  <p className="text-xs text-[#82776D] mb-1">Delivery Address</p>
                  <p className="font-medium text-[#292521]">{selectedOrder.customerDetails.name}</p>
                  <p className="text-[#665C52]">{selectedOrder.customerDetails.address}</p>
                  <p className="text-[#665C52]">
                    {selectedOrder.customerDetails.city} {selectedOrder.customerDetails.postalCode}
                  </p>
                  <p className="text-[#665C52]">{selectedOrder.customerDetails.phone}</p>
                </div>
                <dl className="space-y-1.5 sm:text-right">
                  <div className="flex sm:justify-end gap-6">
                    <dt className="text-[#665C52]">Subtotal</dt>
                    <dd className="tabular-nums w-24">{formatCurrency(selectedOrder.subtotal, settings.currency)}</dd>
                  </div>
                  <div className="flex sm:justify-end gap-6">
                    <dt className="text-[#665C52]">Delivery</dt>
                    <dd className="tabular-nums w-24">
                      {selectedOrder.deliveryCharge === 0
                        ? 'Free'
                        : formatCurrency(selectedOrder.deliveryCharge, settings.currency)}
                    </dd>
                  </div>
                  <div className="flex sm:justify-end gap-6 font-semibold text-[#292521] pt-1">
                    <dt>Total</dt>
                    <dd className="tabular-nums w-24">{formatCurrency(selectedOrder.totalAmount, settings.currency)}</dd>
                  </div>
                </dl>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#E6DDD1] rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAF7F2] border-b border-[#E6DDD1] text-xs text-[#82776D]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Order Number</th>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Items</th>
                    <th className="py-3 px-4 font-medium">Payment</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE1]">
                  {orders.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrder(order)}
                      className="cursor-pointer hover:bg-[#FAF7F2] transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-medium text-[#292521] whitespace-nowrap">
                        {order.orderNumber}
                      </td>
                      <td className="py-3.5 px-4 text-[#665C52] whitespace-nowrap tabular-nums">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-[#665C52] tabular-nums">{order.items.length}</td>
                      <td className="py-3.5 px-4 text-[#665C52] whitespace-nowrap">{order.paymentMethod}</td>
                      <td className="py-3.5 px-4 font-medium text-[#292521] whitespace-nowrap">
                        {order.orderStatus}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-[#292521] tabular-nums whitespace-nowrap">
                        {formatCurrency(order.totalAmount, settings.currency)}
                      </td>
                    </tr>
                  ))}
                  {orders.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-[#82776D]">
                        No orders found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-7 bg-white border border-[#E6DDD1] rounded-xl p-6 sm:p-8 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#292521] mb-2">Profile Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#665C52] mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#665C52] mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1.5">Phone Number</label>
              <input
                type="tel"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1.5">Street Address</label>
              <input
                type="text"
                value={profile.street}
                onChange={(e) => setProfile({ ...profile, street: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input
                type="text"
                placeholder="City"
                value={profile.city}
                onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                className="px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
              />
              <input
                type="text"
                placeholder="Postal Code"
                value={profile.postalCode}
                onChange={(e) => setProfile({ ...profile, postalCode: e.target.value })}
                className="px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
              />
              <input
                type="text"
                placeholder="Country"
                value={profile.country}
                onChange={(e) => setProfile({ ...profile, country: e.target.value })}
                className="px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>

          <form
            onSubmit={handlePasswordChange}
            className="lg:col-span-5 bg-white border border-[#E6DDD1] rounded-xl p-6 sm:p-8 space-y-4 h-fit"
          >
            <h2 className="font-display text-2xl font-semibold text-[#292521] mb-2">Change Password</h2>
            <input
              type="password"
              required
              placeholder="Current password"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="New password (min 8 chars)"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
            />
            <input
              type="password"
              required
              placeholder="Confirm new password"
              value={passwords.confirmPassword}
              onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingPassword}
              className="w-full py-2.5 rounded-md bg-[#292521] text-white text-sm font-medium hover:bg-[#A65D43] disabled:opacity-60"
            >
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
