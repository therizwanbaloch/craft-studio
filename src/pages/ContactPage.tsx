import React, { useState } from 'react';
import { api, getErrorMessage } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';

export function ContactPage() {
  const { settings } = useStore();
  const { showToast } = useToast();

  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/inquiries', form);
      showToast(res.data?.message || 'Your message has been sent.');
      setSubmitted(true);
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 animate-soft-enter">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-5 space-y-6">
          <p className="text-xs font-medium tracking-wider text-[#A65D43]">Contact the Studio</p>
          <h1 className="font-display text-4xl font-semibold text-[#292521] leading-tight">
            Commissions, custom gifts, and order questions.
          </h1>
          <p className="text-sm text-[#665C52] leading-relaxed">
            Whether you are commissioning custom ceramics, arranging corporate gift crates, or checking on an existing order, send a note and our studio team will reply promptly.
          </p>

          <dl className="pt-4 space-y-4 border-t border-[#E6DDD1] text-sm">
            {settings.contactDetails.hours && (
              <div>
                <dt className="text-xs text-[#82776D] mb-0.5">Studio Hours</dt>
                <dd className="text-[#292521] font-medium">{settings.contactDetails.hours}</dd>
              </div>
            )}
            {settings.contactDetails.email && (
              <div>
                <dt className="text-xs text-[#82776D] mb-0.5">Email</dt>
                <dd className="text-[#292521] font-medium">{settings.contactDetails.email}</dd>
              </div>
            )}
            {settings.contactDetails.phone && (
              <div>
                <dt className="text-xs text-[#82776D] mb-0.5">Phone</dt>
                <dd className="text-[#292521] font-medium">{settings.contactDetails.phone}</dd>
              </div>
            )}
            {settings.contactDetails.address && (
              <div>
                <dt className="text-xs text-[#82776D] mb-0.5">Workshop Address</dt>
                <dd className="text-[#292521] font-medium">{settings.contactDetails.address}</dd>
              </div>
            )}
          </dl>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E6DDD1] rounded-xl p-6 sm:p-8">
          {submitted ? (
            <div className="py-10 text-center space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#292521]">Inquiry Received</h2>
              <p className="text-sm text-[#665C52] max-w-md mx-auto">
                Thank you for writing to {settings.studioName}. Your inquiry is saved in our studio inbox and we will follow up soon.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="px-5 py-2.5 rounded-md border border-[#E6DDD1] text-sm font-medium text-[#292521] hover:border-[#A65D43]"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <h2 className="font-display text-2xl font-semibold text-[#292521]">Send a Message</h2>

              {error && (
                <p className="text-sm text-[#A63D2A] bg-[#FDF4F2] border border-[#E7C2B9] rounded-md px-4 py-2.5">
                  {error}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#665C52] mb-1.5">Full Name</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                    placeholder="Your name"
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
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#665C52] mb-1.5">Subject</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none"
                  placeholder="Custom order, gift box, delivery inquiry..."
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#665C52] mb-1.5">Message</label>
                <textarea
                  required
                  minLength={10}
                  rows={5}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-md border border-[#E6DDD1] bg-[#FAF7F2] text-sm focus:border-[#A65D43] focus:outline-none resize-y"
                  placeholder="Share details about the piece, quantities, or preferred timeline."
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-6 py-3 rounded-md bg-[#A65D43] text-white text-sm font-medium hover:bg-[#8C4B34] transition-colors disabled:opacity-60"
              >
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
