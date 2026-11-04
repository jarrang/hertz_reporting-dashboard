/* Read-only Query Studio diagnostic. A complete latest run returns zero rows. */
SELECT
    t.RunID,
    t.PeriodKey,
    t.ScopeKey,
    CASE WHEN t.CampaignCount > 5 THEN 7 ELSE t.CampaignCount + 2 END AS ExpectedRows,
    COUNT(i.RowKey) AS ActualRows
FROM RPT_UI_EmailPeriod t
LEFT JOIN RPT_UI_EmailInsight i
    ON i.RunID = t.RunID
   AND i.PeriodKey = t.PeriodKey
   AND i.ScopeKey = t.ScopeKey
WHERE t.RowKey = 'TOTAL'
  AND t.RowType = 'TOTAL'
  AND t.RunID = (
      SELECT TOP 1 r.RunID
      FROM RPT_UI_Run r
      WHERE r.DashboardKey = 'HERTZ_EMEA'
        AND r.Status = 'READY'
      ORDER BY r.CompletedAt DESC, r.RunID DESC
  )
GROUP BY t.RunID, t.PeriodKey, t.ScopeKey, t.CampaignCount
HAVING COUNT(i.RowKey) <> CASE WHEN t.CampaignCount > 5 THEN 7 ELSE t.CampaignCount + 2 END
