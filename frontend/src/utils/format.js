// Formats a number as Philippine pesos, e.g. 1950 -> ₱1,950
export const peso = (n) => '\u20B1' + (Number(n) || 0).toLocaleString('en-PH');

// "just now", "51m ago", "3h ago", "2d ago", then a plain date
export function timeAgo(date) {
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(date).toLocaleDateString();
}

// "2026-11-11" -> "Nov 11, 2026" (reads the date parts directly, so no timezone shift)
export function shortDate(value) {
  if (!value) return '';
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(value);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
