/* Read-only Query Studio diagnostic for the latest READY run. */
SELECT
    i.RunID,
    i.PeriodKey,
    i.RowType,
    COUNT(*) AS InsightRows
FROM RPT_UI_EmailInsight i
WHERE i.RunID = (
    SELECT TOP 1 r.RunID
    FROM RPT_UI_Run r
    WHERE r.DashboardKey = 'HERTZ_EMEA'
      AND r.Status = 'READY'
    ORDER BY r.CompletedAt DESC, r.RunID DESC
)
GROUP BY i.RunID, i.PeriodKey, i.RowType
