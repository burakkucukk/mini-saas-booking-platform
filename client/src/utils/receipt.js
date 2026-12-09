import { formatDateLong, formatClock } from './dates';
import { formatDuration, formatPrice } from './format';

export const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

const STATUS_LABEL = { confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No-show' };

/** Self-contained, print-friendly receipt document for one appointment (customer-portal shape). */
export function buildReceiptHtml(a, customer) {
  const rows = [
    ['Service', a.service.title],
    ['Duration', formatDuration(a.service.durationMin)],
    ['Date', formatDateLong(a.date)],
    ['Time', `${formatClock(a.startTime)} – ${formatClock(a.endTime)}`],
    ['Specialist', a.staff.name],
    ['Status', STATUS_LABEL[a.status] || a.status],
    customer && ['Customer', customer.name],
  ].filter(Boolean);

  const accent = /^#[0-9a-f]{6}$/i.test(a.business.accentColor || '') ? a.business.accentColor : '#4f46e5';
  const paid = a.status === 'completed';

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Receipt #${a.id} - ${escapeHtml(a.business.name)}</title>
<style>
  *{box-sizing:border-box} body{margin:0;padding:40px;font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;color:#0f172a;background:#fff}
  .sheet{max-width:560px;margin:0 auto}
  .top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid ${accent};padding-bottom:18px}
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
    <div><h1>${escapeHtml(a.business.name)}</h1>
    ${a.business.address ? `<div class="muted">${escapeHtml(a.business.address)}</div>` : ''}
    ${a.business.phone ? `<div class="muted">${escapeHtml(a.business.phone)}</div>` : ''}</div>
    <div class="ref">Receipt<strong>#${a.id}</strong></div>
  </div>
  <table>${rows.map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`).join('')}</table>
  <div class="total"><span>${paid ? 'Total' : 'Price'}</span><strong>${escapeHtml(formatPrice(a.priceSnapshot))}</strong></div>
  <p class="foot">Payment is made directly to the business. Thank you for booking with Mini-SaaS.</p>
</div></body></html>`;
}

/** Opens the browser print dialog (Save as PDF works too) for an HTML document, using a hidden iframe so no pop-up is needed. */
export function printHtml(html) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => setTimeout(() => frame.remove(), 1000);
  frame.contentWindow.addEventListener('afterprint', cleanup);
  // Give the document a tick to lay out before printing.
  setTimeout(() => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    cleanup();
  }, 150);
}

export const printReceipt = (appointment, customer) => printHtml(buildReceiptHtml(appointment, customer));
