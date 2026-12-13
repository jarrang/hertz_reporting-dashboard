// Activity 060 and source pagination use 25 rows. Fetch one extra to detect overflow.

// Keep PageNumber, RowNumber and the browser's all-page export checks in step.
function pageNumber(total) {
  var raw = String(adapter.param('page') || '1'),
    n = /^[1-9][0-9]{0,6}$/.test(raw) ? Number(raw) : 1;
  return Math.min(n, Math.max(1, Math.ceil(total / 25)));
}

function pageRows(de, scope, type, total) {
  var n = pageNumber(total),
    rows = [],
    filters = [['PageNumber', n]];
  if (type) {
    filters.push(['RowType', type]);
  }
  if (total > 0) {
    rows = read(de, 26, 'RowNumber ASC', scoped(scope, filters));
  }
  var expected = Math.min(25, Math.max(0, total - (n - 1) * 25));
  if (rows.length !== expected) {
    fail('PAGE_UNAVAILABLE');
  }
  for (var j = 0; j < rows.length; j++) {
    if (requiredCount(rows[j].RowNumber) !== (n - 1) * 25 + j + 1) {
      fail('INVALID_PAGE');
    }
  }
  payload.pagination = {
    page: n,
    pages: Math.max(1, Math.ceil(total / 25)),
    total: total
  };
  return rows;
}
