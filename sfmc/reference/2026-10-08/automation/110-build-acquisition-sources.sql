/*
HERTZ | Reporting | 110-build-acquisition-sources
Target: RPT_UI_AcquisitionPeriod
Action: Append
*/
SELECT
    ranked.RunID, ranked.PeriodKey, ranked.ScopeKey, ranked.RowKey,
    'SOURCE' AS RowType,
    ranked.SourceSystem, ranked.SourceCode, ranked.SubscriberCount,
    CAST(FLOOR((ranked.RowNumber - 1) / 25.0) + 1 AS INT) AS PageNumber,
    ranked.RowNumber,
    ranked.SourceCount
FROM (
    SELECT base.*,
        ROW_NUMBER() OVER (
            PARTITION BY base.RunID, base.PeriodKey, base.ScopeKey
            ORDER BY base.SubscriberCount DESC, base.RowKey ASC
        ) AS RowNumber,
        COUNT(*) OVER (
            PARTITION BY base.RunID, base.PeriodKey, base.ScopeKey
        ) AS SourceCount
    FROM (
        SELECT
            p.RunID, p.PeriodKey,
            'M=' + CASE WHEN mf.IsAll = 1 THEN 'ALL' ELSE src.MarketCode END
                + '|A=' + CASE WHEN af.IsAll = 1 THEN 'ALL' ELSE src.AudienceType END AS ScopeKey,
            'S:' + RIGHT('00' + CAST(LEN(UPPER(LTRIM(RTRIM(COALESCE(src.SourceSystem, 'UNKNOWN'))))) AS VARCHAR(2)), 2)
            + ':' + UPPER(LTRIM(RTRIM(COALESCE(src.SourceSystem, 'UNKNOWN'))))
            + '|'
            + RIGHT('00' + CAST(LEN(UPPER(LTRIM(RTRIM(COALESCE(src.SourceCode, 'UNKNOWN'))))) AS VARCHAR(2)), 2)
            + ':' + UPPER(LTRIM(RTRIM(COALESCE(src.SourceCode, 'UNKNOWN')))) AS RowKey,
            MIN(COALESCE(src.SourceSystem, 'UNKNOWN')) AS SourceSystem,
            MIN(COALESCE(src.SourceCode, 'UNKNOWN')) AS SourceCode,
            CAST(SUM(src.SubscriberCount) AS DECIMAL(18,0)) AS SubscriberCount
        FROM RPT_UI_Period p
        INNER JOIN RPT_UI_Run r ON r.RunID = p.RunID
        INNER JOIN RPT_Agg_AudienceAcquisition src
            ON src.AcquisitionDate >= p.PeriodStart
           AND src.AcquisitionDate < p.PeriodEndExclusive
        CROSS JOIN (SELECT 0 AS IsAll UNION ALL SELECT 1) mf
        CROSS JOIN (SELECT 0 AS IsAll UNION ALL SELECT 1) af
        WHERE r.DashboardKey = 'HERTZ_EMEA'
          AND r.Status = 'BUILDING'
          AND p.Area = 'ACQUISITION'
          AND p.ReasonCode = 'DAILY_BUILD'
          AND (mf.IsAll = 1 OR src.MarketCode <> 'UNKNOWN')
          AND (af.IsAll = 1 OR src.AudienceType <> 'UNKNOWN')
        GROUP BY
            p.RunID, p.PeriodKey,
            CASE WHEN mf.IsAll = 1 THEN 'ALL' ELSE src.MarketCode END,
            CASE WHEN af.IsAll = 1 THEN 'ALL' ELSE src.AudienceType END,
            UPPER(LTRIM(RTRIM(COALESCE(src.SourceSystem, 'UNKNOWN')))),
            UPPER(LTRIM(RTRIM(COALESCE(src.SourceCode, 'UNKNOWN'))))
    ) base
) ranked
