// Platform integration only. Keep calculations out of the native SFMC adapter.
var payload;
try {
  Platform.Response.SetResponseHeader('Cache-Control', 'no-store, private, max-age=0');
  Platform.Response.SetResponseHeader('X-Content-Type-Options', 'nosniff');
  Platform.Response.SetResponseHeader('Referrer-Policy', 'no-referrer');
  Platform.Response.SetResponseHeader('X-Frame-Options', 'DENY');
  Platform.Response.SetResponseHeader('Content-Security-Policy', "frame-ancestors 'none'");
  var authorised = String(Platform.Variable.GetValue('@hertzReportingAuthorised')) === '1';
  if (!authorised) {
    throw new Error('ACCESS_REQUIRED');
  }
  var views = CONFIG.views;
  for (var v = 0; v < views.length; v++) {
    var url = String(CONFIG.urls[views[v]] || '');
    if (url.indexOf('https://') !== 0) {
      throw new Error('CONFIGURATION_REQUIRED');
    }
  }
  payload = loadHertzReport({
    param: function (name) {
      return Platform.Request.GetQueryStringParameter(name);
    },
    read: function (de, limit, order, filters) {
      var names = [],
        values = [],
        i;
      for (i = 0; i < filters.length; i++) {
        names.push(filters[i][0]);
        values.push(filters[i][1]);
      }
      return Platform.Function.LookupOrderedRows(de, limit, order, names, values) || [];
    },
    timestamp: function (value) {
      /* Refresh formatting is optional: it must never prevent the report loading. */
      try {
        if (value === null || value === undefined || String(value) === '') {
          return null;
        }
        Platform.Variable.SetValue('@hertzRunCompletedAt', value);
        var expression = '%' + '%=FormatDate(@hertzRunCompletedAt,"yyyy-MM-dd","HH:mm:ss","en-US")=%' + '%';
        var formatted = String(Platform.Function.TreatAsContent(expression));
        if (formatted.length !== 19 ||
          formatted.charAt(4) !== '-' ||
          formatted.charAt(7) !== '-' ||
          formatted.charAt(10) !== ' ' ||
          formatted.charAt(13) !== ':' ||
          formatted.charAt(16) !== ':') {
          return null;
        }
        /* Now() values are stored in fixed UTC-6 system time. */
        return formatted.substring(0, 10) + 'T' + formatted.substring(11) + '-06:00';
      } catch (timestampError) {
        return null;
      }
    },
    date: function (value) {
      /* Fixed AMPscript expression; the value is passed as data, never interpolated into code. */
      Platform.Variable.SetValue('@hertzDateValue', value);
      /* Assemble delimiters at runtime so the page parser cannot evaluate this early. */
      var expression = '%' + '%=FormatDate(@hertzDateValue,"yyyy-MM-dd","","en-US")=%' + '%';
      return Platform.Function.TreatAsContent(expression);
    }
  }, CONFIG, VIEW, true);
} catch (error) {
  /* Do not expose stack traces, DE contents or raw platform error messages. */
  var code = String(error.message || error.description || '');
  if (code !== 'ACCESS_REQUIRED' && code !== 'NO_READY_RUN' && code !== 'CONFIGURATION_REQUIRED') {
    code = 'REPORT_UNAVAILABLE';
  }
  payload = {
    ok: false,
    error: code
  };
}
