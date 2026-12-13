// Warehouse counts stay strict. A malformed optional GA4 field affects that field only.
function decimalMetric(value, allowNegative) {
  if (value === null || value === undefined || String(value) === '') {
    return null;
  }
  var n = Number(value);
  if (!isFinite(n) || Math.abs(n) > 9007199254740991 || !allowNegative && n < 0) {
    fail('INVALID_GA4_METRIC');
  }
  return n;
}

var metricFields = ['Sends', 'Delivered', 'UniqueOpens', 'UniqueClicks', 'Unsubscribes', 'Bounces', 'Complaints'];

function metrics(row) {
  var out = {},
    i;
  for (i = 0; i < metricFields.length; i++) {
    out[metricFields[i]] = count(row[metricFields[i]]);
  }
  return out;
}

function campaignRow(r) {
  var m = metrics(r);
  m.JobID = requiredCount(r.JobID);
  m.EmailName = String(r.EmailName || '');
  m.SendDate = date(r.SendDate);
  m.MarketCode = String(r.MarketCode || 'UNKNOWN');
  m.AudienceType = String(r.AudienceType || 'UNKNOWN');
  m.SendStage = String(r.SendStage || 'UNKNOWN');
  // Keep SFMC counts and identifiers strict. Optional GA4 fields fail individually.
  var status = 'UNAVAILABLE';
  try {
    status = String(r.GA4MatchStatus || 'NO_DATA');
  } catch (missingStatus) {}
  if (status !== 'MATCHED' && status !== 'PARTIAL' && status !== 'NO_DATA' && status !== 'MULTI_JOB') status = 'UNAVAILABLE';
  m.GA4MatchStatus = status;
  if (status === 'MATCHED' || status === 'PARTIAL') {
    var fields = [
      'GA4Sessions',
      'GA4EngagedSessions',
      'GA4Views',
      'GA4Transactions',
      'GA4PurchaseRevenue',
      'GA4EcommercePurchases',
      'GA4KeyEvents'
    ];
    for (var f = 0; f < fields.length; f++) {
      var field = fields[f];
      try {
        var raw = r[field];
        if (raw !== null &&
          raw !== undefined &&
          String(raw) !== '' &&
          !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(String(raw))) {
          fail('INVALID_GA4_METRIC');
        }
        m[field] = field === 'GA4KeyEvents' || field === 'GA4PurchaseRevenue' ? decimalMetric(raw, field === 'GA4PurchaseRevenue') : count(raw);
      } catch (invalidGa4Field) {
        m[field] = null;
        m.GA4InvalidMetric = true;
      }
    }
  }
  return m;
}

// All send eligibility decisions belong to staging activity 030.
var emailScope = 'M=' + market + '|A=' + audience + '|K=BAU|S=' + stage;
var total = one(config.de.email, 'RowKey ASC', scoped(emailScope, [['RowKey', 'TOTAL']]));
payload.total = metrics(total);
payload.total.CampaignCount = requiredCount(total.CampaignCount);
