/*
HERTZ | Reporting | 065-build-email-insights
Target: RPT_UI_EmailInsight
Action: Append
Run in its own sequential step after 060, before 120.
Only prepared UI rows for the current BUILDING run are read.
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
    ranked.Complaints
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
    stageTotal.Complaints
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
