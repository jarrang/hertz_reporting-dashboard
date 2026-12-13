// Activity 065 ranks up to five sends, compares two stages and pads five revenue slots.
// Activity 030 excludes test sends. A small audience is never grounds for exclusion here.
// Each panel owns its validation and publishes only a complete group.

// The ordered lookup already supplies the order within each group.
function clickInsights(rows, expected) {
  var result = [],
    seen = {},
    i,
    r,
    send,
    id;
  if (rows.length !== expected) {
    fail('INVALID_CLICK_COUNT');
  }
  for (i = 0; i < rows.length; i++) {
    r = rows[i];
    if (String(r.RowKey) !== 'TOP:' + (i + 1) || requiredCount(r.SortOrder) !== i + 1) {
      fail('INVALID_CLICK_RANK');
    }
    send = campaignRow(r);
    id = 'J:' + String(send.JobID);
    if (seen[id]) {
      fail('DUPLICATE_CLICK_JOB');
    }
    seen[id] = true;
    result.push(send);
  }
  return result;
}

function stageInsights(rows) {
  var result = [],
    i,
    r,
    key,
    values;
  if (rows.length !== 2) {
    fail('INVALID_STAGE_COUNT');
  }
  for (i = 0; i < 2; i++) {
    r = rows[i];
    key = i === 0 ? 'PNT' : 'RM';
    if (String(r.RowKey) !== 'STAGE:' + key || String(r.SendStage) !== key || requiredCount(r.SortOrder) !== 6 + i) {
      fail('INVALID_STAGE');
    }
    values = metrics(r);
    values.SendStage = key;
    result.push(values);
  }
  return result;
}

function revenueInsights(rows) {
  var result = [],
    seen = {},
    empty = false,
    i,
    r,
    send,
    id;
  if (rows.length !== 5) {
    fail('INVALID_REVENUE_COUNT');
  }
  for (i = 0; i < rows.length; i++) {
    r = rows[i];
    if (String(r.RowKey) !== 'REVENUE:' + (i + 1) || requiredCount(r.SortOrder) !== 8 + i) {
      fail('INVALID_REVENUE_RANK');
    }
    // The automation pads the end of a short ranking with empty jobs.
    if (r.JobID === null || r.JobID === undefined || String(r.JobID) === '') {
      empty = true;
      continue;
    }
    if (empty) {
      fail('INVALID_REVENUE_GAP');
    }
    send = campaignRow(r);
    id = 'J:' + String(send.JobID);
    if (seen[id] || !(send.GA4PurchaseRevenue > 0) || send.GA4MatchStatus !== 'MATCHED' && send.GA4MatchStatus !== 'PARTIAL') {
      fail('INVALID_REVENUE_JOB');
    }
    seen[id] = true;
    result.push(send);
  }
  return result;
}

function loadOverviewInsights(out, scope) {
  out.topCampaigns = [];
  out.topCampaignsAvailable = false;
  out.stageTotals = [];
  out.stageComparisonAvailable = false;
  out.topRevenue = [];
  out.topRevenueAvailable = false;
  var prepared,
    clicks = [],
    stages = [],
    revenue = [],
    i,
    r,
    type,
    key;
  try {
    // Up to 5 clicks, 2 stages and 5 revenue slots, plus one overflow row.
    prepared = read(config.de.insight, 13, 'SortOrder ASC', scoped(scope));
  } catch (readError) {
    note('insights.lookup', 'LOOKUP_FAILED');
    return;
  }
  for (i = 0; i < prepared.length; i++) {
    try {
      r = prepared[i];
      if (!r) {
        continue;
      }
      type = String(r.RowType);
      key = String(r.RowKey);
      // A mislabelled row must not displace a valid row in another group.
      if (type === 'TOP_SEND' && key.indexOf('TOP:') === 0) {
        clicks.push(r);
      } else if (type === 'STAGE' && key.indexOf('STAGE:') === 0) {
        stages.push(r);
      } else if (type === 'TOP_GA4' && key.indexOf('REVENUE:') === 0) {
        revenue.push(r);
      }
    } catch (unreadableRow) {
      // The affected group must still meet its exact count and key checks.
    }
  }
  try {
    out.topCampaigns = clickInsights(clicks, Math.min(5, out.total.CampaignCount));
    out.topCampaignsAvailable = true;
  } catch (clickError) {
    note('insights.clicks', 'INVALID_CLICKS');
    out.topCampaignsAvailable = false;
  }
  try {
    out.stageTotals = stageInsights(stages);
    out.stageComparisonAvailable = true;
  } catch (stageError) {
    note('insights.stages', 'INVALID_STAGES');
    out.stageComparisonAvailable = false;
  }
  try {
    out.topRevenue = revenueInsights(revenue);
    out.topRevenueAvailable = true;
  } catch (revenueError) {
    note('insights.revenue', 'INVALID_REVENUE');
    out.topRevenueAvailable = false;
  }
}

var trendType = selectedType === 'MONTH' ? 'DAY' : 'MONTH';
var trend = read(config.de.email, 33, 'BucketDate ASC', scoped(emailScope, [['RowType', trendType]]));
if (trend.length > (trendType === 'DAY' ? 31 : 12)) {
  fail('ROW_BUDGET');
}
payload.trend = transform(trend, function (r) {
  var m = metrics(r);
  m.BucketDate = date(r.BucketDate);
  return m;
});
loadOverviewInsights(payload, emailScope);
