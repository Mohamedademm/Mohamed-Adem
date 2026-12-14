/** "2023 - Aujourd'hui" ; vide si aucune date. */
export function period(start, end, presentLabel) {
  const s = typeof start === 'string' ? start : '';
  const e = typeof end === 'string' && end ? end : s ? presentLabel : '';
  return [s, e].filter(Boolean).join(' - ');
}
