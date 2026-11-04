/*
HERTZ | Reporting | 060-build-campaign-pages
Target: RPT_UI_Campaign
Action: Append
*/
SELECT
    ranked.RunID, ranked.PeriodKey, ranked.ScopeKey, ranked.JobID,
    CAST(FLOOR((ranked.RowNumber - 1) / 25.0) + 1 AS INT) AS PageNumber,
    ranked.RowNumber,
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
    SELECT base.*,
        ROW_NUMBER() OVER (
            PARTITION BY base.RunID, base.PeriodKey, base.ScopeKey
            ORDER BY base.SendDate DESC, base.JobID DESC
        ) AS RowNumber
    FROM (
        SELECT
            p.RunID, p.PeriodKey,
            'M=' + m.MarketFilter + '|A=' + a.AudienceFilter + '|K=BAU|S=' + s.StageFilter AS ScopeKey,
            j.JobID, j.EmailName, j.SendDate, j.MarketCode, j.AudienceType, j.SendStage,
            j.Sends,
            j.Delivered,
            j.Bounces,
            j.UniqueOpens,
            j.UniqueClicks,
            j.Unsubscribes,
            j.Complaints
        FROM RPT_UI_Period p
        INNER JOIN RPT_UI_Run r ON r.RunID = p.RunID
        INNER JOIN RPT_UI_JobStage j
    ON j.SendKind = 'BAU'
   AND j.HasSummary = 1
   AND (COALESCE(j.Sends, 0) > 0 OR COALESCE(j.Delivered, 0) > 0)
   AND j.SendDate >= p.PeriodStart
   AND j.SendDate < p.PeriodEndExclusive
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
WHERE r.DashboardKey = 'HERTZ_EMEA'
  AND r.Status = 'BUILDING'
  AND p.Area = 'EMAIL_BAU'
  AND p.ReasonCode = 'DAILY_BUILD'
   AND (m.MarketFilter = 'ALL' OR j.MarketCode = m.MarketFilter)
   AND (a.AudienceFilter = 'ALL' OR j.AudienceType = a.AudienceFilter)
   AND (s.StageFilter = 'ALL' OR j.SendStage = s.StageFilter)
    ) base
) ranked
