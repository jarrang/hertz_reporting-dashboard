const $ = id => document.getElementById(id);
const escapeHTML = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);
const nf = new Intl.NumberFormat('en-GB'),
  pf = new Intl.NumberFormat('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
const df = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC'
});
const runDf = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Europe/London',
  timeZoneName: 'short'
});
const num = n => n === null || n === undefined ? 'N/A' : nf.format(n);
const ratio = (a, b) => a === null || b === null || !b ? null : a / b;
const pct = n => n === null || n === undefined ? 'N/A' : pf.format(n * 100) + '%';
const fmt = s => s ? df.format(new Date(s + 'T00:00:00Z')) : 'N/A';
const fmtRun = s => {
  const d = s ? new Date(s) : null;
  return d && !Number.isNaN(d.getTime()) ? runDf.format(d) : 'unavailable';
};
