const { query } = require('../config/db');

const toInvoice = (r) => ({
  id: r.id,
  invoiceNumber: r.invoice_number,
  plan: r.plan,
  description: r.description,
  amountCents: r.amount_cents,
  currency: r.currency,
  cardBrand: r.card_brand,
  cardLast4: r.card_last4,
  status: r.status,
  paidAt: r.paid_at.toISOString(),
});

/** Invoices of one business, newest first. */
async function listByBusiness(businessId) {
  const { rows } = await query(
    `SELECT id, invoice_number, plan, description, amount_cents, currency, card_brand, card_last4, status, paid_at
     FROM invoices WHERE business_id = $1 ORDER BY paid_at DESC, id DESC`,
    [businessId]
  );
  return rows.map(toInvoice);
}

/** Inserts a paid invoice inside the caller's transaction; the number (INV-YYYY-NNNN) is derived from the row id. */
async function createPaid(client, { businessId, plan, description, amountCents, currency = 'TRY', cardBrand, cardLast4 }) {
  const { rows: seq } = await client.query("SELECT nextval(pg_get_serial_sequence('invoices', 'id')) AS id");
  const id = Number(seq[0].id);
  const number = `INV-${new Date().getFullYear()}-${String(id).padStart(4, '0')}`;
  const { rows } = await client.query(
    `INSERT INTO invoices (id, business_id, invoice_number, plan, description, amount_cents, currency, card_brand, card_last4)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING id, invoice_number, plan, description, amount_cents, currency, card_brand, card_last4, status, paid_at`,
    [id, businessId, number, plan, description, amountCents, currency, cardBrand, cardLast4]
  );
  return toInvoice(rows[0]);
}

module.exports = { listByBusiness, createPaid };
