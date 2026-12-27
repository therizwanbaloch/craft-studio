import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ShoppingBag, Menu, X, User as UserIcon } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { api, getErrorMessage } from '../lib/api';
import { useToast } from '../context/ToastContext';

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Products', to: '/products' },
  { label: 'Categories', to: '/products?view=categories' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { settings } = useStore();
  const { itemCount } = useCart();
  const { isAuthenticated, isAdmin, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const isCategoriesView = location.pathname === '/products' && new URLSearchParams(location.search).get('view') === 'categories';

  const [mobileOpen, setMobileOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [submittingNews, setSubmittingNews] = useState(false);
  const [bagPulse, setBagPulse] = useState(false);

  React.useEffect(() => {
    if (itemCount === 0) return;
    setBagPulse(true);
    const id = window.setTimeout(() => setBagPulse(false), 260);
    return () => window.clearTimeout(id);
  }, [itemCount]);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubmittingNews(true);
    try {
      const res = await api.post('/newsletter', { email: newsletterEmail.trim() });
      showToast(res.data?.message || 'Subscribed to studio updates.');
      setNewsletterEmail('');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSubmittingNews(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#292521]">
      {settings.promoBannerEnabled && settings.promoBannerText && !bannerDismissed && (
        <div className="bg-[#292521] text-[#FAF7F2] text-xs h-9 px-4 flex items-center justify-center relative">
          <p className="truncate pr-6 tracking-wide">{settings.promoBannerText}</p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 text-[#D8B99A] hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#E6DDD1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <Link
            to="/"
            className="font-display text-lg lg:text-xl font-semibold tracking-tight text-[#292521] whitespace-nowrap shrink-0"
          >
            {settings.studioName}
          </Link>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-7 text-sm font-medium text-[#6B6157]" aria-label="Main">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => {
                  const active =
                    item.label === 'Categories'
                      ? isCategoriesView
                      : item.label === 'Products'
                      ? isActive && !isCategoriesView
                      : isActive;
                  return `whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                    active
                      ? 'text-[#292521] border-[#A65D43]'
                      : 'border-transparent hover:text-[#292521] hover:border-[#D8B99A]'
                  }`;
                }}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: Primary action cluster (Account + Bag) */}
          <div className="flex items-center gap-4 shrink-0">
            <Link
              to={isAuthenticated ? (isAdmin ? '/admin' : '/dashboard') : '/login'}
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-[#292521] hover:text-[#A65D43] transition-colors whitespace-nowrap shrink-0"
            >
              <UserIcon className="w-4 h-4 stroke-[1.75]" />
              <span>{isAuthenticated ? (isAdmin ? 'Admin' : user?.name.split(' ')[0]) : 'Sign In'}</span>
            </Link>

            <button
              type="button"
              onClick={() => navigate('/cart')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-sm bg-[#292521] text-white text-xs font-medium hover:bg-[#A65D43] transition-colors whitespace-nowrap shrink-0 ${
                bagPulse ? 'animate-bag-pop bg-[#A65D43]' : ''
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="tabular-nums">Bag ({itemCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 -mr-2 text-[#292521]"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-[#E6DDD1] bg-white px-4 py-4 space-y-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 text-sm font-medium text-[#292521] border-b border-[#F2ECE3] last:border-0"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to={isAuthenticated ? (isAdmin ? '/admin' : '/dashboard') : '/login'}
              onClick={() => setMobileOpen(false)}
              className="block py-2.5 text-sm font-medium text-[#A65D43]"
            >
              {isAuthenticated ? (isAdmin ? 'Admin Dashboard' : 'My Account') : 'Sign In / Register'}
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-[#292521] text-[#EDE6DC] mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-white">{settings.studioName}</h2>
            <p className="text-sm text-[#CFC5B8] leading-relaxed max-w-sm">
              {settings.footerText}
            </p>
            {(settings.contactDetails.email || settings.contactDetails.phone || settings.contactDetails.address) && (
              <div className="text-xs text-[#B9AEA0] space-y-1 pt-2">
                {settings.contactDetails.email && <p>{settings.contactDetails.email}</p>}
                {settings.contactDetails.phone && <p>{settings.contactDetails.phone}</p>}
                {settings.contactDetails.address && <p>{settings.contactDetails.address}</p>}
              </div>
            )}
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-xs font-semibold tracking-wider text-[#D8B99A]">Shop</p>
            <ul className="space-y-2 text-sm text-[#CFC5B8]">
              <li><Link to="/products" className="hover:text-white transition-colors">All Products</Link></li>
              <li><Link to="/products?featured=true" className="hover:text-white transition-colors">Featured Pieces</Link></li>
              <li><Link to="/products?bestSeller=true" className="hover:text-white transition-colors">Best Sellers</Link></li>
              <li><Link to="/products?sort=newest" className="hover:text-white transition-colors">New Arrivals</Link></li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-xs font-semibold tracking-wider text-[#D8B99A]">Studio</p>
            <ul className="space-y-2 text-sm text-[#CFC5B8]">
              <li><Link to="/about" className="hover:text-white transition-colors">Our Story</Link></li>
              <li><Link to="/contact" className="hover:text-white transition-colors">Contact Us</Link></li>
              <li><Link to="/track-order" className="hover:text-white transition-colors">Track Order</Link></li>
              <li><Link to="/dashboard" className="hover:text-white transition-colors">My Account</Link></li>
              <li><Link to="/admin/login" className="hover:text-white transition-colors">Admin Console</Link></li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <p className="text-xs font-semibold tracking-wider text-[#D8B99A]">Newsletter</p>
            <p className="text-sm text-[#CFC5B8]">
              Occasional emails when new small-batch releases go live.
            </p>
            <form onSubmit={handleNewsletter} className="flex gap-2 pt-1">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Your email address"
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-md bg-[#36312C] border border-[#4D453E] text-sm text-white placeholder-[#9C9184] focus:border-[#D8B99A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submittingNews}
                className="px-4 py-2.5 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {submittingNews ? 'Joining...' : 'Join'}
              </button>
            </form>
          </div>
        </div>

        <div className="border-t border-[#3C3630]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#A89E91]">
            <p>© {new Date().getFullYear()} {settings.studioName}. All rights reserved.</p>
            <p>{settings.contactDetails.hours || 'Handmade in small batches'}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
