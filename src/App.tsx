import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { StoreProvider } from './context/StoreContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { CustomerDashboardPage } from './pages/CustomerDashboardPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminOverview } from './pages/admin/AdminOverview';
import { AdminProducts } from './pages/admin/AdminProducts';
import { AdminCategories } from './pages/admin/AdminCategories';
import { AdminOrders } from './pages/admin/AdminOrders';
import { AdminCustomers } from './pages/admin/AdminCustomers';
import { AdminInventory } from './pages/admin/AdminInventory';
import { AdminInquiries } from './pages/admin/AdminInquiries';
import { AdminSettings } from './pages/admin/AdminSettings';

function SessionLoading() {
  return (
    <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center px-4">
      <div className="text-center space-y-3">
        <div className="w-6 h-6 mx-auto rounded-full border-2 border-[#E6DDD1] border-t-[#A65D43] animate-spin" />
        <p className="text-xs tracking-wide text-[#82776D]">Checking session…</p>
      </div>
    </div>
  );
}

function RequireCustomer({ children, message }: { children: React.ReactNode; message?: string }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();
  if (loading) return <SessionLoading />;
  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: `${location.pathname}${location.search}`,
          message: message || 'Please sign in to access this page.',
        }}
      />
    );
  }
  if (isAdmin) {
    return <Navigate to="/admin" replace />;
  }
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { isAdmin, loading } = useAuth();
  if (loading) return <SessionLoading />;
  if (!isAdmin) return <Navigate to="/admin/login" replace />;
  return <>{children}</>;
}

function StoreRoute({ children }: { children: React.ReactNode }) {
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <StoreProvider>
          <AuthProvider>
            <CartProvider>
              <Routes>
                {/* Public Storefront */}
                <Route path="/" element={<StoreRoute><HomePage /></StoreRoute>} />
                <Route path="/products" element={<StoreRoute><ProductsPage /></StoreRoute>} />
                <Route path="/products/:id" element={<StoreRoute><ProductDetailsPage /></StoreRoute>} />
                <Route path="/about" element={<StoreRoute><AboutPage /></StoreRoute>} />
                <Route path="/contact" element={<StoreRoute><ContactPage /></StoreRoute>} />
                <Route path="/track-order" element={<StoreRoute><TrackOrderPage /></StoreRoute>} />
                <Route
                  path="/cart"
                  element={
                    <RequireCustomer message="Please sign in to view your shopping cart.">
                      <StoreRoute><CartPage /></StoreRoute>
                    </RequireCustomer>
                  }
                />
                <Route
                  path="/checkout"
                  element={
                    <RequireCustomer message="Please sign in to proceed to checkout.">
                      <StoreRoute><CheckoutPage /></StoreRoute>
                    </RequireCustomer>
                  }
                />
                <Route path="/login" element={<StoreRoute><LoginPage /></StoreRoute>} />
                <Route path="/register" element={<StoreRoute><RegisterPage /></StoreRoute>} />
                <Route path="/forgot-password" element={<StoreRoute><ForgotPasswordPage /></StoreRoute>} />

                {/* Customer Dashboard */}
                <Route
                  path="/dashboard"
                  element={
                    <RequireCustomer>
                      <StoreRoute>
                        <CustomerDashboardPage />
                      </StoreRoute>
                    </RequireCustomer>
                  }
                />
                <Route
                  path="/customer-dashboard"
                  element={
                    <RequireCustomer>
                      <StoreRoute>
                        <CustomerDashboardPage />
                      </StoreRoute>
                    </RequireCustomer>
                  }
                />
                <Route
                  path="/my-orders"
                  element={
                    <RequireCustomer>
                      <StoreRoute>
                        <CustomerDashboardPage initialTab="orders" />
                      </StoreRoute>
                    </RequireCustomer>
                  }
                />

                {/* Admin Authentication */}
                <Route path="/admin/login" element={<AdminLoginPage />} />

                {/* Protected Admin Console */}
                <Route
                  path="/admin/*"
                  element={
                    <RequireAdmin>
                      <AdminLayout>
                        <Routes>
                          <Route index element={<AdminOverview />} />
                          <Route path="products" element={<AdminProducts />} />
                          <Route path="categories" element={<AdminCategories />} />
                          <Route path="orders" element={<AdminOrders />} />
                          <Route path="customers" element={<AdminCustomers />} />
                          <Route path="inventory" element={<AdminInventory />} />
                          <Route path="inquiries" element={<AdminInquiries />} />
                          <Route path="settings" element={<AdminSettings />} />
                          <Route path="*" element={<Navigate to="/admin" replace />} />
                        </Routes>
                      </AdminLayout>
                    </RequireAdmin>
                  }
                />

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </CartProvider>
          </AuthProvider>
        </StoreProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
