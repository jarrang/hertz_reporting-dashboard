// Helpers inside loadHertzReport. Only the SFMC adapter or a local fixture may supply rows.
function fail(code) {
  throw new Error(code);
}
if (!authorised) {
  fail('ACCESS_REQUIRED');
}
if (page !== VIEW) fail('INVALID_VIEW');

// Only the local test adapter implements issue(). The report never carries internal errors.
function note(section, reason) {
  if (typeof adapter.issue === 'function') adapter.issue(section, reason);
}

function choice(name, values, fallback) {
  var value = String(adapter.param(name) || '').toUpperCase(),
    i;
  for (i = 0; i < values.length; i++) {
    if (value === values[i]) {
      return value;
    }
  }
  return fallback;
}

function read(de, limit, order, filters) {
  var result = adapter.read(de, limit, order, filters) || [];
  if (result.length > limit) {
    fail('ROW_BUDGET');
  }
  return result;
}
