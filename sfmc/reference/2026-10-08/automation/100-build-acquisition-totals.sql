/*
HERTZ | Reporting | 100-build-acquisition-totals
Target: RPT_UI_AcquisitionPeriod
Action: Append
*/
SELECT
    p.RunID, p.PeriodKey,
    'M=' + m.MarketFilter + '|A=' + a.AudienceFilter AS ScopeKey,
    'TOTAL' AS RowKey,
    'TOTAL' AS RowType,
    CAST(NULL AS VARCHAR(50)) AS SourceSystem,
    CAST(NULL AS VARCHAR(50)) AS SourceCode,
    CAST(COALESCE(SUM(src.SubscriberCount), 0) AS DECIMAL(18,0)) AS SubscriberCount,
    0 AS PageNumber,
    0 AS RowNumber,
    COUNT(DISTINCT CASE WHEN src.AcquisitionDate IS NOT NULL THEN
        RIGHT('00' + CAST(LEN(UPPER(LTRIM(RTRIM(COALESCE(src.SourceSystem, 'UNKNOWN'))))) AS VARCHAR(2)), 2)
            + ':' + UPPER(LTRIM(RTRIM(COALESCE(src.SourceSystem, 'UNKNOWN'))))
            + '|'
            + RIGHT('00' + CAST(LEN(UPPER(LTRIM(RTRIM(COALESCE(src.SourceCode, 'UNKNOWN'))))) AS VARCHAR(2)), 2)
            + ':' + UPPER(LTRIM(RTRIM(COALESCE(src.SourceCode, 'UNKNOWN'))))
        ELSE NULL END) AS SourceCount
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
LEFT JOIN RPT_Agg_AudienceAcquisition src
    ON src.AcquisitionDate >= p.PeriodStart
   AND src.AcquisitionDate < p.PeriodEndExclusive
   AND (m.MarketFilter = 'ALL' OR src.MarketCode = m.MarketFilter)
   AND (a.AudienceFilter = 'ALL' OR src.AudienceType = a.AudienceFilter)
WHERE r.DashboardKey = 'HERTZ_EMEA'
  AND r.Status = 'BUILDING'
  AND p.Area = 'ACQUISITION'
  AND p.ReasonCode = 'DAILY_BUILD'
GROUP BY p.RunID, p.PeriodKey, m.MarketFilter, a.AudienceFilter
