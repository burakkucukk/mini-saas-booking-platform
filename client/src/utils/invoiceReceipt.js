import { escapeHtml } from './receipt';
import i18n, { currentLocale } from '../i18n';

const money = (cents, currency) => new Intl.NumberFormat(currentLocale(), { style: 'currency', currency }).format(cents / 100);
const longDate = (iso) => new Date(iso).toLocaleDateString(currentLocale(), { month: 'long', day: 'numeric', year: 'numeric' });

/** Self-contained, print-friendly receipt for one subscription invoice. */
export function buildInvoiceReceiptHtml(inv, businessName) {
  const t = (key, opts) => i18n.t(key, opts);
  const rows = [
    [t('invoiceReceipt.number'), inv.invoiceNumber],
    [t('invoiceReceipt.datePaid'), longDate(inv.paidAt)],
    [t('invoiceReceipt.description'), inv.description],
    [t('invoiceReceipt.method'), inv.cardBrand ? `${inv.cardBrand} •••• ${inv.cardLast4}` : '—'],
    [t('invoiceReceipt.status'), t('billing.paid')],
  ];
  return `<!doctype html>
<html lang="${currentLocale().slice(0, 2)}"><head><meta charset="utf-8"><title>${t('receipt.title')} ${escapeHtml(inv.invoiceNumber)}</title>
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
    <div><h1>Mini-SaaS</h1><div class="muted">${t('invoiceReceipt.billedTo', { name: escapeHtml(businessName) })}</div></div>
    <div class="ref">${t('receipt.title')}<strong>${escapeHtml(inv.invoiceNumber)}</strong></div>
  </div>
  <table>${rows.map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`).join('')}</table>
  <div class="total"><span>${t('invoiceReceipt.totalPaid')}</span><strong>${escapeHtml(money(inv.amountCents, inv.currency))}</strong></div>
  <p class="foot">${t('invoiceReceipt.footer')}</p>
</div></body></html>`;
}
