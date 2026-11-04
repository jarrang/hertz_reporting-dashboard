/*
HERTZ | Reporting | 040-build-bau-email-totals
Target: RPT_UI_EmailPeriod
Action: Append
*/
SELECT
    p.RunID,
    p.PeriodKey,
    'M=' + m.MarketFilter + '|A=' + a.AudienceFilter + '|K=BAU|S=' + s.StageFilter AS ScopeKey,
    'TOTAL' AS RowKey,
    'TOTAL' AS RowType,
    CAST(NULL AS DATETIME) AS BucketDate,
    COUNT(j.JobID) AS JobCount,
    COUNT(j.JobID) AS CampaignCount,
    CAST(CEILING(COUNT(j.JobID) / 25.0) AS INT) AS CampaignPageCount,
    CAST(COALESCE(SUM(j.Sends), 0) AS DECIMAL(18,0)) AS Sends,
    CAST(COALESCE(SUM(j.Delivered), 0) AS DECIMAL(18,0)) AS Delivered,
    CAST(COALESCE(SUM(j.Bounces), 0) AS DECIMAL(18,0)) AS Bounces,
    CAST(COALESCE(SUM(j.UniqueOpens), 0) AS DECIMAL(18,0)) AS UniqueOpens,
    CAST(COALESCE(SUM(j.UniqueClicks), 0) AS DECIMAL(18,0)) AS UniqueClicks,
    CAST(COALESCE(SUM(j.Unsubscribes), 0) AS DECIMAL(18,0)) AS Unsubscribes,
    CAST(COALESCE(SUM(j.Complaints), 0) AS DECIMAL(18,0)) AS Complaints
FROM RPT_UI_Period p
INNER JOIN RPT_UI_Run r ON r.RunID = p.RunID
CROSS JOIN (
    SELECT 'ALL' AS MarketFilter
    UNION ALL SELECT 'GB'
    UNION ALL SELECT 'FR'
    UNION ALL SELECT 'DE'
    UNION ALL SELECT 'IT'
    UNION ALL SELECT 'ES'
    UNION ALL SELECT 'NL'
    UNION ALL SELECT 'BE'
    UNION ALL SELECT 'LU'
    UNION ALL SELECT 'NO'
    UNION ALL SELECT 'SE'
    UNION ALL SELECT 'CZ'
    UNION ALL SELECT 'SK'
) m
CROSS JOIN (
    SELECT 'ALL' AS AudienceFilter
    UNION ALL SELECT 'MEMBER'
    UNION ALL SELECT 'NON_MEMBER'
) a
CROSS JOIN (
    SELECT 'ALL' AS StageFilter
    UNION ALL SELECT 'PNT'
    UNION ALL SELECT 'RM'
) s
LEFT JOIN RPT_UI_JobStage j
    ON j.SendKind = 'BAU'
   AND j.HasSummary = 1
   AND (COALESCE(j.Sends, 0) > 0 OR COALESCE(j.Delivered, 0) > 0)
   AND j.SendDate >= p.PeriodStart
   AND j.SendDate < p.PeriodEndExclusive
   AND (m.MarketFilter = 'ALL' OR j.MarketCode = m.MarketFilter)
   AND (a.AudienceFilter = 'ALL' OR j.AudienceType = a.AudienceFilter)
   AND (s.StageFilter = 'ALL' OR j.SendStage = s.StageFilter)
WHERE r.DashboardKey = 'HERTZ_EMEA'
  AND r.Status = 'BUILDING'
  AND p.Area = 'EMAIL_BAU'
  AND p.ReasonCode = 'DAILY_BUILD'
GROUP BY p.RunID, p.PeriodKey, m.MarketFilter, a.AudienceFilter, s.StageFilter
