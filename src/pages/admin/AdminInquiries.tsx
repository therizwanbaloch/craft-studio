import React, { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api, formatDateTime, getErrorMessage } from '../../lib/api';
import { ContactInquiry, InquiryStatus } from '../../lib/types';
import { useToast } from '../../context/ToastContext';

export function AdminInquiries() {
  const { showToast } = useToast();
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<ContactInquiry | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/inquiries');
      setInquiries(res.data?.inquiries || []);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const setStatus = async (id: string, status: InquiryStatus) => {
    try {
      await api.patch(`/admin/inquiries/${id}/status`, { status });
      showToast(`Inquiry marked as ${status}.`, 'info');
      await load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/admin/inquiries/${deleteTarget.id}`);
      showToast('Inquiry deleted.', 'info');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6 animate-soft-enter">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#292521]">Customer Inquiries</h1>
        <p className="text-sm text-[#82776D] mt-1">Read messages from the storefront Contact page and update their status.</p>
      </div>

      {loading ? (
        <p className="text-sm text-[#82776D]">Loading inquiries...</p>
      ) : inquiries.length === 0 ? (
        <div className="bg-white border border-[#E6DDD1] rounded-lg p-12 text-center text-sm text-[#82776D]">
          No customer inquiries yet.
        </div>
      ) : (
        <div className="space-y-4">
          {inquiries.map((inq) => (
            <article key={inq.id} className="bg-white border border-[#E6DDD1] rounded-lg p-6 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#292521]">{inq.subject}</h2>
                  <p className="text-xs text-[#82776D] mt-0.5 tabular-nums">
                    {inq.name} · {inq.email} · {formatDateTime(inq.createdAt)}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    inq.status === 'Unread'
                      ? 'text-[#A65D43]'
                      : inq.status === 'Resolved'
                      ? 'text-[#5A6B47]'
                      : 'text-[#665C52]'
                  }`}
                >
                  {inq.status}
                </span>
              </div>

              <p className="text-sm text-[#4C443C] leading-relaxed whitespace-pre-wrap">{inq.message}</p>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F0EAE1]">
                <div className="flex flex-wrap gap-2">
                  {(['Unread', 'Read', 'Resolved'] as InquiryStatus[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      disabled={inq.status === s}
                      onClick={() => setStatus(inq.id, s)}
                      className={`px-3 py-1.5 rounded border text-xs font-medium transition-colors ${
                        inq.status === s
                          ? 'bg-[#292521] text-white border-[#292521]'
                          : 'border-[#E6DDD1] text-[#292521] hover:border-[#A65D43]'
                      }`}
                    >
                      Mark {s}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(inq)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#A63D2A] hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E6DDD1] w-full max-w-md p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#292521]">Delete Inquiry</h2>
            <p className="text-sm text-[#665C52]">
              Permanently remove the message “{deleteTarget.subject}” from {deleteTarget.name}?
            </p>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#E6DDD1]">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-md border border-[#E6DDD1] text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 rounded-md bg-[#A63D2A] text-white text-sm font-medium"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
