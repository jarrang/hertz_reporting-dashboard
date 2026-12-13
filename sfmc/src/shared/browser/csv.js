function csvText(rows) {
  const safe = v => {
    // Keep signed amounts numeric and protect text from spreadsheet formula evaluation.
    if (Number.isFinite(v)) return '"' + String(v) + '"';
    let s = String(v ?? '');
    if (/^[\s]*[=+@\-]|^[\t\r\n]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  return '\ufeff' + rows.map(r => r.map(safe).join(',')).join('\r\n');
}
