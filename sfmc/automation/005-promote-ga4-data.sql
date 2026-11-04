SELECT
    s.ReportDate,
    s.CampaignName,
    s.Sessions,
    s.EngagedSessions,
    s.Views,
    s.Transactions,
    s.PurchaseRevenue,
    s.AveragePurchaseRevenue,
    s.EcommercePurchases,
    s.KeyEvents
FROM [RPT_GA4_DailyCampaign_STAGE] s
INNER JOIN (
    SELECT TOP 1
        r.BatchId
    FROM [RPT_GA4_RunControl] r
    INNER JOIN (
        SELECT
            d.BatchId,
            SUM(d.DayRows) AS StagedRows,
            COUNT(*) AS StagedDays,
            MIN(d.ReportDate) AS FirstDate,
            MAX(d.ReportDate) AS LastDate,
            MAX(d.DayRows) AS LargestDayRows
        FROM (
            SELECT
                BatchId,
                ReportDate,
                COUNT(*) AS DayRows
            FROM [RPT_GA4_DailyCampaign_STAGE]
            GROUP BY BatchId, ReportDate
        ) d
        GROUP BY d.BatchId
    ) v
        ON r.BatchId = v.BatchId
    WHERE r.Status = 'Complete'
        AND r.CompletedAt IS NOT NULL
        AND r.ExpectedDays = 14
        AND r.ExpectedRows > 0
        AND v.StagedRows = r.ExpectedRows
        AND v.StagedDays = r.ExpectedDays
        AND v.FirstDate = r.WindowStart
        AND v.LastDate = r.WindowEnd
        AND v.LargestDayRows < 2000
    ORDER BY r.StartedAt DESC, r.BatchId DESC
) ready
    ON s.BatchId = ready.BatchId
