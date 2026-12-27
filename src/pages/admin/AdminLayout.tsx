import React, { useState } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  ShoppingCart,
  Users,
  Boxes,
  Mail,
  Settings,
  LogOut,
  ExternalLink,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';

const ADMIN_NAV = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Products', to: '/admin/products', icon: Package },
  { label: 'Categories', to: '/admin/categories', icon: FolderTree },
  { label: 'Orders', to: '/admin/orders', icon: ShoppingCart },
  { label: 'Customers', to: '/admin/customers', icon: Users },
  { label: 'Inventory', to: '/admin/inventory', icon: Boxes },
  { label: 'Inquiries', to: '/admin/inquiries', icon: Mail },
  { label: 'Settings & Content', to: '/admin/settings', icon: Settings },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, logout, sessionExpiresAt } = useAuth();
  const { settings } = useStore();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const currentItem =
    ADMIN_NAV.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) || ADMIN_NAV[0];

  const sessionExpiryLabel = React.useMemo(() => {
    if (!sessionExpiresAt) return null;
    const msLeft = new Date(sessionExpiresAt).getTime() - Date.now();
    if (Number.isNaN(msLeft) || msLeft <= 0) return 'Session expiring';
    const hrs = Math.floor(msLeft / 3600000);
    const mins = Math.floor((msLeft % 3600000) / 60000);
    return hrs > 0 ? `Valid for ${hrs}h ${mins}m` : `Valid for ${Math.max(1, mins)}m`;
  }, [sessionExpiresAt]);

  const handleLogout = async () => {
    await logout();
    showToast('Signed out of administrator console.', 'info');
    navigate('/admin/login');
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#292521] flex">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#292521] text-[#EDE6DC] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#3D3731]">
          <Link to="/admin" className="font-display text-lg font-semibold text-white truncate">
            {settings.studioName}
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden text-[#CFC5B8]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto" aria-label="Admin Navigation">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#A65D43] text-white'
                      : 'text-[#CFC5B8] hover:bg-[#3A332D] hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#3D3731] space-y-2">
          <div className="px-2 pb-1">
            <p className="text-xs font-medium text-white truncate">{user?.name}</p>
            <p className="text-[11px] text-[#B9AEA0] truncate">{user?.email}</p>
            {sessionExpiryLabel && (
              <p className="text-[11px] text-[#D8B99A] mt-1 tabular-nums">{sessionExpiryLabel}</p>
            )}
          </div>
          <Link
            to="/"
            className="flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium text-[#CFC5B8] hover:bg-[#3A332D] hover:text-white transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View Storefront
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium text-[#E5B8A8] hover:bg-[#3A332D] transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E6DDD1] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 -ml-1.5 text-[#292521]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#82776D] hidden sm:inline">Admin</span>
              <span className="text-[#CFC5B8] hidden sm:inline">/</span>
              <span className="font-semibold text-[#292521] truncate">{currentItem.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <Link
              to="/"
              className="text-xs font-medium text-[#665C52] hover:text-[#A65D43] whitespace-nowrap"
            >
              Open Store
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="hidden sm:inline-flex text-xs font-medium text-[#292521] hover:text-[#A65D43] whitespace-nowrap"
            >
              Log out
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
