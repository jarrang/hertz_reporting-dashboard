/*
HERTZ | Reporting | 050-build-bau-email-trend
Target: RPT_UI_EmailPeriod
Action: Append
*/
SELECT
    b.RunID,
    b.PeriodKey,
    'M=' + m.MarketFilter + '|A=' + a.AudienceFilter + '|K=BAU|S=' + s.StageFilter AS ScopeKey,
    CASE WHEN b.RowType = 'DAY' THEN
        'D:' + CAST(YEAR(b.BucketDate) AS VARCHAR(4))
        + RIGHT('0' + CAST(MONTH(b.BucketDate) AS VARCHAR(2)), 2)
        + RIGHT('0' + CAST(DAY(b.BucketDate) AS VARCHAR(2)), 2)
    ELSE
        'M:' + CAST(YEAR(b.BucketDate) AS VARCHAR(4))
        + RIGHT('0' + CAST(MONTH(b.BucketDate) AS VARCHAR(2)), 2)
    END AS RowKey,
    b.RowType,
    b.BucketDate,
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
FROM (
    SELECT
        p.RunID, p.PeriodKey, p.PeriodType,
        CASE WHEN p.PeriodType = 'MONTH' THEN 'DAY' ELSE 'MONTH' END AS RowType,
        CASE WHEN p.PeriodType = 'MONTH' THEN DATEADD(DAY, n.n, p.PeriodStart)
             ELSE DATEADD(MONTH, n.n, p.PeriodStart) END AS BucketDate,
        CASE
            WHEN p.PeriodType = 'MONTH' THEN DATEADD(DAY, n.n + 1, p.PeriodStart)
            WHEN DATEADD(MONTH, n.n + 1, p.PeriodStart) > p.PeriodEndExclusive
                THEN p.PeriodEndExclusive
            ELSE DATEADD(MONTH, n.n + 1, p.PeriodStart)
        END AS BucketEnd
    FROM RPT_UI_Period p
    INNER JOIN RPT_UI_Run r ON r.RunID = p.RunID
    CROSS JOIN (
        SELECT 0 AS n
        UNION ALL SELECT 1
        UNION ALL SELECT 2
        UNION ALL SELECT 3
        UNION ALL SELECT 4
        UNION ALL SELECT 5
        UNION ALL SELECT 6
        UNION ALL SELECT 7
        UNION ALL SELECT 8
        UNION ALL SELECT 9
        UNION ALL SELECT 10
        UNION ALL SELECT 11
        UNION ALL SELECT 12
        UNION ALL SELECT 13
        UNION ALL SELECT 14
        UNION ALL SELECT 15
        UNION ALL SELECT 16
        UNION ALL SELECT 17
        UNION ALL SELECT 18
        UNION ALL SELECT 19
        UNION ALL SELECT 20
        UNION ALL SELECT 21
        UNION ALL SELECT 22
        UNION ALL SELECT 23
        UNION ALL SELECT 24
        UNION ALL SELECT 25
        UNION ALL SELECT 26
        UNION ALL SELECT 27
        UNION ALL SELECT 28
        UNION ALL SELECT 29
        UNION ALL SELECT 30
    ) n
    WHERE r.DashboardKey = 'HERTZ_EMEA'
      AND r.Status = 'BUILDING'
      AND p.Area = 'EMAIL_BAU'
      AND p.ReasonCode = 'DAILY_BUILD'
      AND (
          (p.PeriodType = 'MONTH' AND n.n < DATEDIFF(DAY, p.PeriodStart, p.PeriodEndExclusive))
          OR (
              p.PeriodType <> 'MONTH'
              AND n.n <= DATEDIFF(MONTH, p.PeriodStart, DATEADD(DAY, -1, p.PeriodEndExclusive))
          )
      )
) b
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
   AND j.SendDate >= b.BucketDate
   AND j.SendDate < b.BucketEnd
   AND (m.MarketFilter = 'ALL' OR j.MarketCode = m.MarketFilter)
   AND (a.AudienceFilter = 'ALL' OR j.AudienceType = a.AudienceFilter)
   AND (s.StageFilter = 'ALL' OR j.SendStage = s.StageFilter)
GROUP BY b.RunID, b.PeriodKey, b.RowType, b.BucketDate,
    m.MarketFilter, a.AudienceFilter, s.StageFilter
