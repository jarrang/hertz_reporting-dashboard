/*
HERTZ | Reporting | 065-build-email-insights
Target: RPT_UI_EmailInsight
Action: Append
Run in its own sequential step after 060, before 120.
Only prepared UI rows for the current BUILDING run are read.
Five GA4 revenue slots (filled or empty) are added per period/scope.
*/
SELECT
    ranked.RunID,
    ranked.PeriodKey,
    ranked.ScopeKey,
    'TOP:' + CAST(ranked.InsightRank AS VARCHAR(10)) AS RowKey,
    'TOP_SEND' AS RowType,
    CAST(ranked.InsightRank AS INT) AS SortOrder,
    ranked.JobID,
    ranked.EmailName,
    ranked.SendDate,
    ranked.MarketCode,
    ranked.AudienceType,
    ranked.SendStage,
    ranked.Sends,
    ranked.Delivered,
    ranked.Bounces,
    ranked.UniqueOpens,
    ranked.UniqueClicks,
    ranked.Unsubscribes,
    ranked.Complaints,
    ranked.GA4Sessions,
    ranked.GA4EngagedSessions,
    ranked.GA4Views,
    ranked.GA4Transactions,
    ranked.GA4PurchaseRevenue,
    ranked.GA4EcommercePurchases,
    ranked.GA4KeyEvents,
    ranked.GA4MatchStatus
FROM (
    SELECT c.*,
        ROW_NUMBER() OVER (
            PARTITION BY c.RunID, c.PeriodKey, c.ScopeKey
            ORDER BY c.UniqueClicks DESC, c.Delivered DESC, c.JobID DESC
        ) AS InsightRank
    FROM RPT_UI_Campaign c
    INNER JOIN RPT_UI_Run r ON r.RunID = c.RunID
    WHERE r.DashboardKey = 'HERTZ_EMEA'
      AND r.Status = 'BUILDING'
      AND r.DefinitionVersion = 'ui_v2'
) ranked
WHERE ranked.InsightRank <= 5

UNION ALL

SELECT
    viewTotal.RunID,
    viewTotal.PeriodKey,
    viewTotal.ScopeKey,
    'STAGE:' + stages.SendStage AS RowKey,
    'STAGE' AS RowType,
    stages.SortOrder,
    CAST(NULL AS INT) AS JobID,
    CAST(NULL AS VARCHAR(200)) AS EmailName,
    CAST(NULL AS DATETIME) AS SendDate,
    CAST(NULL AS VARCHAR(10)) AS MarketCode,
    CAST(NULL AS VARCHAR(12)) AS AudienceType,
    stages.SendStage,
    stageTotal.Sends,
    stageTotal.Delivered,
    stageTotal.Bounces,
    stageTotal.UniqueOpens,
    stageTotal.UniqueClicks,
    stageTotal.Unsubscribes,
    stageTotal.Complaints,
    CAST(NULL AS INT) AS GA4Sessions,
    CAST(NULL AS INT) AS GA4EngagedSessions,
    CAST(NULL AS INT) AS GA4Views,
    CAST(NULL AS INT) AS GA4Transactions,
    CAST(NULL AS DECIMAL(18,2)) AS GA4PurchaseRevenue,
    CAST(NULL AS INT) AS GA4EcommercePurchases,
    CAST(NULL AS DECIMAL(18,6)) AS GA4KeyEvents,
    CAST(NULL AS VARCHAR(20)) AS GA4MatchStatus
FROM RPT_UI_EmailPeriod viewTotal
INNER JOIN RPT_UI_Run r ON r.RunID = viewTotal.RunID
CROSS JOIN (
    SELECT 'PNT' AS SendStage, 6 AS SortOrder
    UNION ALL SELECT 'RM', 7
) stages
INNER JOIN RPT_UI_EmailPeriod stageTotal
    ON stageTotal.RunID = viewTotal.RunID
   AND stageTotal.PeriodKey = viewTotal.PeriodKey
   AND stageTotal.ScopeKey =
       LEFT(viewTotal.ScopeKey, CHARINDEX('|S=', viewTotal.ScopeKey) + 2)
       + stages.SendStage
   AND stageTotal.RowKey = 'TOTAL'
   AND stageTotal.RowType = 'TOTAL'
WHERE r.DashboardKey = 'HERTZ_EMEA'
  AND r.Status = 'BUILDING'
  AND r.DefinitionVersion = 'ui_v2'
  AND viewTotal.RowKey = 'TOTAL'
  AND viewTotal.RowType = 'TOTAL'

UNION ALL

/* Exactly five pre-ranked revenue slots per scope. Empty slots have NULL JobID.
   This makes publisher checks deterministic even when no GA4 data exists. */
SELECT
    viewTotal.RunID,
    viewTotal.PeriodKey,
    viewTotal.ScopeKey,
    'REVENUE:' + CAST(slot.RevenueRank AS VARCHAR(10)) AS RowKey,
    'TOP_GA4' AS RowType,
    7 + slot.RevenueRank AS SortOrder,
    revenue.JobID,
    revenue.EmailName,
    revenue.SendDate,
    revenue.MarketCode,
    revenue.AudienceType,
    ISNULL(revenue.SendStage, 'ALL') AS SendStage,
    revenue.Sends,
    revenue.Delivered,
    revenue.Bounces,
    revenue.UniqueOpens,
    revenue.UniqueClicks,
    revenue.Unsubscribes,
    revenue.Complaints,
    revenue.GA4Sessions,
    revenue.GA4EngagedSessions,
    revenue.GA4Views,
    revenue.GA4Transactions,
    revenue.GA4PurchaseRevenue,
    revenue.GA4EcommercePurchases,
    revenue.GA4KeyEvents,
    revenue.GA4MatchStatus
FROM RPT_UI_EmailPeriod viewTotal
INNER JOIN RPT_UI_Run r ON r.RunID = viewTotal.RunID
CROSS JOIN (
    SELECT 1 AS RevenueRank
    UNION ALL SELECT 2
    UNION ALL SELECT 3
    UNION ALL SELECT 4
    UNION ALL SELECT 5
) slot
LEFT JOIN (
    SELECT
        c.*,
        ROW_NUMBER() OVER (
            PARTITION BY c.RunID, c.PeriodKey, c.ScopeKey
            ORDER BY c.GA4PurchaseRevenue DESC, c.GA4Transactions DESC, c.JobID DESC
        ) AS RevenueRank
    FROM RPT_UI_Campaign c
    INNER JOIN RPT_UI_Run active ON active.RunID = c.RunID
    WHERE active.DashboardKey = 'HERTZ_EMEA'
      AND active.Status = 'BUILDING'
      AND active.DefinitionVersion = 'ui_v2'
      AND c.GA4MatchStatus IN ('MATCHED', 'PARTIAL')
      AND c.GA4PurchaseRevenue > 0
) revenue
    ON revenue.RunID = viewTotal.RunID
   AND revenue.PeriodKey = viewTotal.PeriodKey
   AND revenue.ScopeKey = viewTotal.ScopeKey
   AND revenue.RevenueRank = slot.RevenueRank
WHERE r.DashboardKey = 'HERTZ_EMEA'
  AND r.Status = 'BUILDING'
  AND r.DefinitionVersion = 'ui_v2'
  AND viewTotal.RowKey = 'TOTAL'
  AND viewTotal.RowType = 'TOTAL'
