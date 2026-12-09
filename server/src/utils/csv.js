// Safe CSV serialisation (RFC 4180) with spreadsheet formula-injection protection.
const UTF8_BOM = '\uFEFF';

// A cell starting with these characters can be executed as a formula by Excel / Sheets.
const FORMULA_START = /^[=+\-@\t\r]/;
// Plain numbers and phone numbers such as +905551000001 are harmless and must stay untouched.
const NUMERIC = /^[+-]?\d[\d.]*$/;

function escapeCell(value) {
  if (value === null || value === undefined) return '';
  let text = value instanceof Date ? value.toISOString() : String(value);
  if (FORMULA_START.test(text) && !NUMERIC.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** headers: string[]; rows: any[][]. Returns CRLF-separated CSV prefixed with a UTF-8 BOM (opens cleanly in Excel). */
function toCsv(headers, rows) {
  return UTF8_BOM + [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\r\n') + '\r\n';
}

module.exports = { toCsv, escapeCell, UTF8_BOM };
