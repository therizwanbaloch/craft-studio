import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { api, getErrorMessage } from '../lib/api';
import { PendingCartItem } from '../lib/types';

interface LoginLocationState {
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

export function LoginPage() {
  const { login } = useAuth();
  const { syncFromServer } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LoginLocationState | null) || null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      if (user.role === 'admin') {
        showToast(`Welcome back, ${user.name}.`);
        navigate('/admin');
        return;
      }

      // Execute pending add-to-cart strictly after successful authentication
      if (state?.pendingCartItem?.productId) {
        try {
          await api.post('/cart', {
            productId: state.pendingCartItem.productId,
            quantity: state.pendingCartItem.quantity || 1,
          });
          await syncFromServer();
          showToast(
            state.pendingCartItem.productName
              ? `Welcome back, ${user.name}. Added ${state.pendingCartItem.productName} to your bag.`
              : `Welcome back, ${user.name}. Item added to your bag.`
          );
        } catch (cartErr) {
          showToast(getErrorMessage(cartErr, 'Signed in, but could not add that piece to your bag.'), 'error');
        }
      } else {
        showToast(`Welcome back, ${user.name}.`);
      }

      navigate(getSafeRedirect(state?.from, '/dashboard'), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16 animate-soft-enter">
      <div className="bg-white border border-[#E6DDD1] rounded-xl p-8 space-y-6">
        <div>
          <p className="text-xs font-medium tracking-wider text-[#A65D43] mb-1">Customer Account</p>
          <h1 className="font-display text-3xl font-semibold text-[#292521]">Sign In</h1>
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
            <label className="block text-xs font-medium text-[#665C52] mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-[#665C52]">Password</label>
              <Link to="/forgot-password" className="text-xs text-[#A65D43] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] transition-colors disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#E6DDD1] text-center space-y-2 text-xs text-[#665C52]">
          <p>
            New to Creative Craft Studio?{' '}
            <Link to="/register" state={state} className="font-medium text-[#A65D43] hover:underline">
              Create an account
            </Link>
          </p>
          <p>
            Studio administrator?{' '}
            <Link to="/admin/login" className="font-medium text-[#292521] hover:underline">
              Go to Admin Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
