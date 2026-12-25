import React from 'react';
import { Check, XCircle } from 'lucide-react';
import { OrderStatus, OrderStatusHistoryEntry } from '../lib/types';
import { formatDateTime } from '../lib/api';

const STEPS: OrderStatus[] = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Completed'];

interface OrderTrackerProps {
  currentStatus: OrderStatus;
  history?: OrderStatusHistoryEntry[];
}

export function OrderTracker({ currentStatus, history = [] }: OrderTrackerProps) {
  if (currentStatus === 'Cancelled') {
    const cancelEntry = [...history].reverse().find((h) => h.status === 'Cancelled');
    return (
      <div className="rounded-lg border border-[#E7C2B9] bg-[#FDF4F2] p-5 flex items-start gap-3">
        <XCircle className="w-5 h-5 text-[#A63D2A] shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-[#7A2F1F] text-sm">Order Cancelled</p>
          <p className="text-xs text-[#7A2F1F]/80 mt-1">
            {cancelEntry?.note || 'This order has been cancelled and any reserved inventory has been restored.'}
          </p>
          {cancelEntry && (
            <p className="text-xs text-[#82776D] mt-1.5 tabular-nums">{formatDateTime(cancelEntry.timestamp)}</p>
          )}
        </div>
      </div>
    );
  }

  const activeIndex = STEPS.indexOf(currentStatus);

  return (
    <div className="py-2">
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 sm:gap-2">
        {STEPS.map((step, idx) => {
          const isCompleted = idx < activeIndex || currentStatus === 'Completed';
          const isCurrent = idx === activeIndex && currentStatus !== 'Completed';
          const entry = [...history].reverse().find((h) => h.status === step);

          return (
            <div key={step} className="relative flex sm:flex-col items-start sm:items-center gap-3 sm:gap-2">
              {idx < STEPS.length - 1 && (
                <div
                  aria-hidden="true"
                  className={`hidden sm:block absolute top-4 left-1/2 w-full h-px ${
                    idx < activeIndex ? 'bg-[#A65D43]' : 'bg-[#E6DDD1]'
                  }`}
                />
              )}
              <div
                className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium shrink-0 border transition-colors ${
                  isCompleted
                    ? 'bg-[#A65D43] border-[#A65D43] text-white'
                    : isCurrent
                    ? 'bg-white border-[#A65D43] text-[#A65D43] ring-4 ring-[#F3E8E2]'
                    : 'bg-[#FAF7F2] border-[#E6DDD1] text-[#82776D]'
                }`}
              >
                {isCompleted ? <Check className="w-4 h-4" /> : idx + 1}
              </div>
              <div className="sm:text-center min-w-0">
                <p
                  className={`text-xs font-semibold ${
                    isCompleted || isCurrent ? 'text-[#292521]' : 'text-[#82776D]'
                  }`}
                >
                  {step}
                </p>
                {entry && (
                  <p className="text-[11px] text-[#82776D] mt-0.5 tabular-nums">
                    {new Date(entry.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
