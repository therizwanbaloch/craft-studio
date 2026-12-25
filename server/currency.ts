export const CURRENCY_CODE = 'PKR' as const;

const pkrFormatter = new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatPKR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return pkrFormatter
    .format(safe)
    .replace(/^PKR\s*/i, 'Rs. ')
    .replace(/^Rs(?!\.)\s*/i, 'Rs. ');
}
