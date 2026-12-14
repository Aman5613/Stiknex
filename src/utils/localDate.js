// Date helpers that use the user's LOCAL calendar day (toISOString() is UTC: in India it shows "yesterday"
// between 00:00 and 05:30, and local-midnight dates shift back a day).
export function localISO(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Add months without month-end overflow: Jan 31 + 1 month = Feb 28/29 (not Mar 3). */
export function addMonthsClamped(date, n) {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return d;
}
