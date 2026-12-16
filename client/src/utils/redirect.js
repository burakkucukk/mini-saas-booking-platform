/**
 * Returns `value` only when it is a local path, otherwise null (open-redirect guard).
 * Backslashes and control characters are rejected too: browsers turn "/\\host" or "/<tab>/host" into "//host".
 */
export function safeRedirect(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return null;
  return /[\\\u0000-\u001f]/.test(value) ? null : value;
}
