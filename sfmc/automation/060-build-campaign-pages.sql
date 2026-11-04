/*
HERTZ | Reporting | 060-build-campaign-pages | GA4 MVP
Target: RPT_UI_Campaign
Data action: APPEND (unchanged)

Preserves the existing BAU campaign scope and 25-row pagination.
Adds GA4 only when a campaign name identifies exactly one eligible job
within the selected reporting period. Otherwise GA4 values remain NULL.

PARTIAL means GA4 has fewer distinct data dates than the reporting period:
we currently only have September 2026 imported, so YTD is partial.
*/
SELECT
    ranked.RunID,
    ranked.PeriodKey,
    ranked.ScopeKey,
    ranked.JobID,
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
    SELECT
        base.*,
        ROW_NUMBER() OVER (
            PARTITION BY base.RunID, base.PeriodKey, base.ScopeKey
            ORDER BY base.SendDate DESC, base.JobID DESC
        ) AS RowNumber
    FROM (
        SELECT
            eligible.RunID,
            eligible.PeriodKey,
            'M=' + m.MarketFilter + '|A=' + a.AudienceFilter + '|K=BAU|S=' + s.StageFilter AS ScopeKey,
            eligible.JobID,
            eligible.EmailName,
            eligible.SendDate,
            eligible.MarketCode,
            eligible.AudienceType,
            eligible.SendStage,
            eligible.Sends,
            eligible.Delivered,
            eligible.Bounces,
            eligible.UniqueOpens,
            eligible.UniqueClicks,
            eligible.Unsubscribes,
            eligible.Complaints,
            CASE WHEN eligible.NameJobCount = 1 THEN eligible.GA4Sessions ELSE NULL END AS GA4Sessions,
            CASE WHEN eligible.NameJobCount = 1 THEN eligible.GA4EngagedSessions ELSE NULL END AS GA4EngagedSessions,
            CASE WHEN eligible.NameJobCount = 1 THEN eligible.GA4Views ELSE NULL END AS GA4Views,
            CASE WHEN eligible.NameJobCount = 1 THEN eligible.GA4Transactions ELSE NULL END AS GA4Transactions,
            CASE WHEN eligible.NameJobCount = 1 THEN eligible.GA4PurchaseRevenue ELSE NULL END AS GA4PurchaseRevenue,
            CASE WHEN eligible.NameJobCount = 1 THEN eligible.GA4EcommercePurchases ELSE NULL END AS GA4EcommercePurchases,
            CASE WHEN eligible.NameJobCount = 1 THEN eligible.GA4KeyEvents ELSE NULL END AS GA4KeyEvents,
            CASE
                WHEN eligible.GA4CampaignName IS NULL THEN 'NO_DATA'
                WHEN eligible.NameJobCount > 1 THEN 'MULTI_JOB'
                WHEN ISNULL(eligible.GA4CoveredDays, 0) <
                     DATEDIFF(DAY, eligible.PeriodStart, eligible.PeriodEndExclusive)
                THEN 'PARTIAL'
                ELSE 'MATCHED'
            END AS GA4MatchStatus
        FROM (
            SELECT
                p.RunID,
                p.PeriodKey,
                p.PeriodStart,
                p.PeriodEndExclusive,
                j.JobID,
                j.EmailName,
                j.SendDate,
                j.MarketCode,
                j.AudienceType,
                j.SendStage,
                j.Sends,
                j.Delivered,
                j.Bounces,
                j.UniqueOpens,
                j.UniqueClicks,
                j.Unsubscribes,
                j.Complaints,
                COUNT(*) OVER (
                    PARTITION BY p.RunID, p.PeriodKey, UPPER(j.EmailName)
                ) AS NameJobCount,
                ga.CampaignKey AS GA4CampaignName,
                ga.Sessions AS GA4Sessions,
                ga.EngagedSessions AS GA4EngagedSessions,
                ga.Views AS GA4Views,
                ga.Transactions AS GA4Transactions,
                ga.PurchaseRevenue AS GA4PurchaseRevenue,
                ga.EcommercePurchases AS GA4EcommercePurchases,
                ga.KeyEvents AS GA4KeyEvents,
                coverage.GA4CoveredDays
            FROM RPT_UI_Period p
            INNER JOIN RPT_UI_Run r
                ON r.RunID = p.RunID
            INNER JOIN RPT_UI_JobStage j
                ON j.SendKind = 'BAU'
               AND j.HasSummary = 1
               AND (ISNULL(j.Sends, 0) > 0 OR ISNULL(j.Delivered, 0) > 0)
               AND j.SendDate >= p.PeriodStart
               AND j.SendDate < p.PeriodEndExclusive
            LEFT JOIN (
                SELECT
                    gp.RunID,
                    gp.PeriodKey,
                    UPPER(g.CampaignName) AS CampaignKey,
                    SUM(g.Sessions) AS Sessions,
                    SUM(g.EngagedSessions) AS EngagedSessions,
                    SUM(g.Views) AS Views,
                    SUM(g.Transactions) AS Transactions,
                    SUM(g.PurchaseRevenue) AS PurchaseRevenue,
                    SUM(g.EcommercePurchases) AS EcommercePurchases,
                    SUM(g.KeyEvents) AS KeyEvents
                FROM RPT_UI_Period gp
                INNER JOIN RPT_UI_Run gr
                    ON gr.RunID = gp.RunID
                INNER JOIN RPT_GA4_DailyCampaign g
                    ON g.ReportDate >= CONVERT(VARCHAR(10), gp.PeriodStart, 23)
                   AND g.ReportDate < CONVERT(VARCHAR(10), gp.PeriodEndExclusive, 23)
                WHERE gr.DashboardKey = 'HERTZ_EMEA'
                  AND gr.Status = 'BUILDING'
                  AND gp.Area = 'EMAIL_BAU'
                  AND gp.ReasonCode = 'DAILY_BUILD'
                GROUP BY gp.RunID, gp.PeriodKey, UPPER(g.CampaignName)
            ) ga
                ON ga.RunID = p.RunID
               AND ga.PeriodKey = p.PeriodKey
               AND ga.CampaignKey = UPPER(j.EmailName)
            LEFT JOIN (
                SELECT
                    gp.RunID,
                    gp.PeriodKey,
                    COUNT(DISTINCT g.ReportDate) AS GA4CoveredDays
                FROM RPT_UI_Period gp
                INNER JOIN RPT_UI_Run gr
                    ON gr.RunID = gp.RunID
                LEFT JOIN RPT_GA4_DailyCampaign g
                    ON g.ReportDate >= CONVERT(VARCHAR(10), gp.PeriodStart, 23)
                   AND g.ReportDate < CONVERT(VARCHAR(10), gp.PeriodEndExclusive, 23)
                WHERE gr.DashboardKey = 'HERTZ_EMEA'
                  AND gr.Status = 'BUILDING'
                  AND gp.Area = 'EMAIL_BAU'
                  AND gp.ReasonCode = 'DAILY_BUILD'
                GROUP BY gp.RunID, gp.PeriodKey
            ) coverage
                ON coverage.RunID = p.RunID
               AND coverage.PeriodKey = p.PeriodKey
            WHERE r.DashboardKey = 'HERTZ_EMEA'
              AND r.Status = 'BUILDING'
              AND p.Area = 'EMAIL_BAU'
              AND p.ReasonCode = 'DAILY_BUILD'
        ) eligible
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
        WHERE (m.MarketFilter = 'ALL' OR eligible.MarketCode = m.MarketFilter)
          AND (a.AudienceFilter = 'ALL' OR eligible.AudienceType = a.AudienceFilter)
          AND (s.StageFilter = 'ALL' OR eligible.SendStage = s.StageFilter)
    ) base
) ranked
