import { escapeHtml } from './receipt';

const money = (cents, currency) => new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);
const longDate = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/** Self-contained, print-friendly receipt for one subscription invoice. */
export function buildInvoiceReceiptHtml(inv, businessName) {
  const rows = [
    ['Invoice number', inv.invoiceNumber],
    ['Date paid', longDate(inv.paidAt)],
    ['Description', inv.description],
    ['Payment method', inv.cardBrand ? `${inv.cardBrand} •••• ${inv.cardLast4}` : '—'],
    ['Status', 'Paid'],
  ];
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Receipt ${escapeHtml(inv.invoiceNumber)}</title>
<style>
  *{box-sizing:border-box} body{margin:0;padding:40px;font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;color:#0f172a;background:#fff}
  .sheet{max-width:560px;margin:0 auto}
  .top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #4f46e5;padding-bottom:18px}
  h1{margin:0;font-size:22px} .muted{color:#64748b;font-size:13px;margin-top:4px}
  .ref{text-align:right;font-size:13px;color:#64748b} .ref strong{display:block;font-size:16px;color:#0f172a}
  table{width:100%;border-collapse:collapse;margin-top:22px} td{padding:11px 0;border-bottom:1px solid #e2e8f0;font-size:14px}
  td:first-child{color:#64748b;width:38%} td:last-child{text-align:right;font-weight:600}
  .total{display:flex;justify-content:space-between;align-items:center;margin-top:20px;padding:16px 18px;border-radius:12px;background:#f8fafc}
  .total span{font-size:14px;color:#64748b} .total strong{font-size:22px;color:#047857}
  .foot{margin-top:28px;font-size:12px;color:#94a3b8;text-align:center}
  @media print{body{padding:0}}
</style></head><body><div class="sheet">
  <div class="top">
    <div><h1>Mini-SaaS</h1><div class="muted">Billed to ${escapeHtml(businessName)}</div></div>
    <div class="ref">Receipt<strong>${escapeHtml(inv.invoiceNumber)}</strong></div>
  </div>
  <table>${rows.map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`).join('')}</table>
  <div class="total"><span>Total paid</span><strong>${escapeHtml(money(inv.amountCents, inv.currency))}</strong></div>
  <p class="foot">This is a demo receipt from a sandbox checkout. No real charge was made.</p>
</div></body></html>`;
}
