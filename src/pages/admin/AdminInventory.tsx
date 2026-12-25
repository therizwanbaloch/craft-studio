import React, { useCallback, useEffect, useState } from 'react';
import { api, formatDateTime, getErrorMessage } from '../../lib/api';
import { InventoryItem, InventoryLog } from '../../lib/types';
import { useToast } from '../../context/ToastContext';

export function AdminInventory() {
  const { showToast } = useToast();

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [threshold, setThreshold] = useState(5);
  const [filter, setFilter] = useState<'all' | 'low' | 'out'>('all');
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [deltaInput, setDeltaInput] = useState('5');
  const [reasonInput, setReasonInput] = useState('Studio restock');

  const load = useCallback(async () => {
    try {
      const res = await api.get('/admin/inventory');
      setItems(res.data?.items || []);
      setLogs(res.data?.logs || []);
      setThreshold(res.data?.lowStockThreshold ?? 5);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const submitAdjustment = async (productId: string) => {
    const delta = Number(deltaInput);
    if (!Number.isInteger(delta) || delta === 0) {
      showToast('Enter a non-zero integer adjustment (e.g., 5 or -2).', 'error');
      return;
    }
    try {
      await api.post(`/admin/inventory/${productId}/adjust`, { delta, reason: reasonInput });
      showToast('Inventory updated.');
      setAdjustingId(null);
      await load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const filtered = items.filter((item) => {
    if (filter === 'out') return item.stock === 0;
    if (filter === 'low') return item.stock > 0 && item.stock <= threshold;
    return true;
  });

  return (
    <div className="space-y-6 animate-soft-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#292521]">Inventory</h1>
          <p className="text-sm text-[#82776D] mt-1">
            Low-stock threshold: <strong className="tabular-nums">{threshold}</strong> units. Negative stock is prevented automatically.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFE9E0] rounded-lg w-fit">
          {([
            ['all', 'All Stock'],
            ['low', 'Low Stock'],
            ['out', 'Out of Stock'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                filter === key ? 'bg-white text-[#292521] shadow-sm' : 'text-[#665C52]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#E6DDD1] rounded-lg overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#FAF7F2] border-b border-[#E6DDD1] text-xs text-[#82776D]">
            <tr>
              <th className="py-3 px-4 font-medium">Product</th>
              <th className="py-3 px-4 font-medium">SKU</th>
              <th className="py-3 px-4 font-medium">Category</th>
              <th className="py-3 px-4 font-medium text-right">Stock</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EAE1]">
            {filtered.map((item) => (
              <tr key={item.id} className="hover:bg-[#FAF7F2]">
                <td className="py-3 px-4 font-medium text-[#292521] whitespace-nowrap">{item.name}</td>
                <td className="py-3 px-4 font-mono text-xs text-[#665C52] whitespace-nowrap">{item.sku || '—'}</td>
                <td className="py-3 px-4 text-[#665C52] whitespace-nowrap">{item.categoryName}</td>
                <td className="py-3 px-4 text-right font-semibold tabular-nums">{item.stock}</td>
                <td
                  className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${
                    item.inventoryStatus === 'Out of Stock'
                      ? 'text-[#A63D2A]'
                      : item.inventoryStatus === 'Low Stock'
                      ? 'text-[#A65D43]'
                      : 'text-[#5A6B47]'
                  }`}
                >
                  {item.inventoryStatus}
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  {adjustingId === item.id ? (
                    <div className="inline-flex items-center gap-2">
                      <input
                        type="number"
                        value={deltaInput}
                        onChange={(e) => setDeltaInput(e.target.value)}
                        className="w-16 px-2 py-1 rounded border border-[#E6DDD1] text-xs tabular-nums"
                        placeholder="+/-"
                      />
                      <input
                        type="text"
                        value={reasonInput}
                        onChange={(e) => setReasonInput(e.target.value)}
                        className="w-32 px-2 py-1 rounded border border-[#E6DDD1] text-xs"
                        placeholder="Reason"
                      />
                      <button
                        type="button"
                        onClick={() => submitAdjustment(item.id)}
                        className="px-2.5 py-1 rounded bg-[#A65D43] text-white text-xs font-medium"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdjustingId(null)}
                        className="text-xs text-[#82776D]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustingId(item.id);
                        setDeltaInput('5');
                        setReasonInput('Studio restock');
                      }}
                      className="text-xs font-medium text-[#A65D43] hover:underline"
                    >
                      Adjust Stock
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white border border-[#E6DDD1] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6DDD1]">
          <h2 className="font-display text-lg font-semibold text-[#292521]">Recent Stock Movements</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAF7F2] text-[#82776D]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Product</th>
                <th className="py-2.5 px-4 font-medium text-right">Change</th>
                <th className="py-2.5 px-4 font-medium text-right">Resulting</th>
                <th className="py-2.5 px-4 font-medium">Reason</th>
                <th className="py-2.5 px-4 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EAE1]">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 px-4 font-medium text-[#292521]">{log.productName}</td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono font-semibold tabular-nums ${
                      log.change < 0 ? 'text-[#A63D2A]' : 'text-[#5A6B47]'
                    }`}
                  >
                    {log.change > 0 ? `+${log.change}` : log.change}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">{log.newStock}</td>
                  <td className="py-2.5 px-4 text-[#665C52]">{log.reason}</td>
                  <td className="py-2.5 px-4 text-[#82776D] tabular-nums whitespace-nowrap">
                    {formatDateTime(log.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
