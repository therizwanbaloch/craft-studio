import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { api, getErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export function AdminLoginPage() {
  const { adminLogin, setupAdmin, isAdmin, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  const [name, setName] = useState('Studio Administrator');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (isAdmin) {
      navigate('/admin', { replace: true });
      return;
    }
    let active = true;
    api
      .get('/auth/admin-setup-status')
      .then((res) => {
        if (active) setNeedsSetup(Boolean(res.data?.needsSetup));
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, isAdmin, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (needsSetup) {
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          setLoading(false);
          return;
        }
        await setupAdmin(name, email, password);
        showToast('Administrator account created. Welcome to the console.');
      } else {
        await adminLogin(email, password);
        showToast('Signed in to administrator console.');
      }
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-[#E6DDD1] rounded-xl p-8 space-y-6">
        <div className="space-y-2">
          <div className="w-10 h-10 rounded-lg bg-[#F3E8E2] text-[#A65D43] flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <p className="text-xs font-medium tracking-wider text-[#A65D43]">
            Creative Craft Studio
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#292521]">
            {needsSetup ? 'Set Up Admin Account' : 'Administrator Sign In'}
          </h1>
          {needsSetup && (
            <p className="text-xs text-[#665C52] leading-relaxed">
              No administrator account exists yet. Create your private studio admin credentials once below; public users cannot register as administrators.
            </p>
          )}
        </div>

        {checking ? (
          <div className="py-8 text-center text-sm text-[#82776D]">Checking studio status...</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <p className="text-sm text-[#A63D2A] bg-[#FDF4F2] border border-[#E7C2B9] rounded-md px-3.5 py-2.5">
                {error}
              </p>
            )}

            {needsSetup && (
              <div>
                <label className="block text-xs font-medium text-[#665C52] mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1.5">Administrator Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@yourstudio.com"
                className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#665C52] mb-1.5">
                {needsSetup ? 'Choose Password (min 8 characters)' : 'Password'}
              </label>
              <input
                type="password"
                required
                minLength={needsSetup ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
              />
            </div>

            {needsSetup && (
              <div>
                <label className="block text-xs font-medium text-[#665C52] mb-1.5">Confirm Password</label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-md bg-[#292521] text-white text-sm font-medium hover:bg-[#A65D43] transition-colors disabled:opacity-60"
            >
              {loading
                ? needsSetup
                  ? 'Creating Admin...'
                  : 'Signing in...'
                : needsSetup
                ? 'Claim Administrator Access'
                : 'Sign In to Dashboard'}
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-[#E6DDD1] text-center">
          <Link to="/" className="text-xs text-[#665C52] hover:text-[#292521]">
            Return to Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
