import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { api, getErrorMessage } from '../lib/api';
import { PendingCartItem } from '../lib/types';

interface RegisterLocationState {
  from?: string;
  message?: string;
  pendingCartItem?: PendingCartItem;
}

function getSafeRedirect(from: unknown, fallback: string): string {
  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/admin')) {
    return from;
  }
  return fallback;
}

export function RegisterPage() {
  const { register } = useAuth();
  const { syncFromServer } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as RegisterLocationState | null) || null;

  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    setLoading(true);
    try {
      const user = await register(form.name, form.email, form.password, form.phone);

      if (state?.pendingCartItem?.productId) {
        try {
          await api.post('/cart', {
            productId: state.pendingCartItem.productId,
            quantity: state.pendingCartItem.quantity || 1,
          });
          await syncFromServer();
          showToast(
            state.pendingCartItem.productName
              ? `Account created, ${user.name}. Added ${state.pendingCartItem.productName} to your bag.`
              : `Account created, ${user.name}. Item added to your bag.`
          );
        } catch (cartErr) {
          showToast(getErrorMessage(cartErr, 'Account created, but could not add that piece to your bag.'), 'error');
        }
      } else {
        showToast('Account created. Welcome to Creative Craft Studio.');
      }

      navigate(getSafeRedirect(state?.from, '/dashboard'), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14 animate-soft-enter">
      <div className="bg-white border border-[#E6DDD1] rounded-xl p-8 space-y-6">
        <div>
          <p className="text-xs font-medium tracking-wider text-[#A65D43] mb-1">Join the Studio</p>
          <h1 className="font-display text-3xl font-semibold text-[#292521]">Create Account</h1>
        </div>

        {state?.message && !error && (
          <p className="text-sm text-[#6E4427] bg-[#FBF4EC] border border-[#E6CDB4] rounded-md px-3.5 py-2.5">
            {state.message}
          </p>
        )}

        {error && (
          <p className="text-sm text-[#A63D2A] bg-[#FDF4F2] border border-[#E7C2B9] rounded-md px-3.5 py-2.5">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#665C52] mb-1.5">Full Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#665C52] mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#665C52] mb-1.5">Phone (Optional)</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#665C52] mb-1.5">Password (min 8 characters)</label>
            <input
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#665C52] mb-1.5">Confirm Password</label>
            <input
              type="password"
              required
              value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] transition-colors disabled:opacity-60"
          >
            {loading ? 'Creating account...' : 'Register'}
          </button>
        </form>

        <p className="text-center text-xs text-[#665C52] pt-4 border-t border-[#E6DDD1]">
          Already have an account?{' '}
          <Link to="/login" state={state} className="font-medium text-[#A65D43] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
