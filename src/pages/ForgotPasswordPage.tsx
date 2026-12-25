import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../lib/api';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setMessage(res.data.message);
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
          <p className="text-xs font-medium tracking-wider text-[#A65D43] mb-1">Account Recovery</p>
          <h1 className="font-display text-3xl font-semibold text-[#292521]">Reset Password</h1>
          <p className="text-xs text-[#665C52] mt-2">
            Enter your account email address to request recovery instructions.
          </p>
        </div>

        {error && <p className="text-sm text-[#A63D2A]">{error}</p>}
        {message && (
          <div className="text-sm text-[#4C443C] bg-[#FAF7F2] border border-[#E6DDD1] rounded-md p-4">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] transition-colors disabled:opacity-60"
          >
            {loading ? 'Checking...' : 'Request Reset'}
          </button>
        </form>

        <p className="text-center text-xs text-[#665C52] pt-4 border-t border-[#E6DDD1]">
          <Link to="/login" className="font-medium text-[#A65D43] hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
