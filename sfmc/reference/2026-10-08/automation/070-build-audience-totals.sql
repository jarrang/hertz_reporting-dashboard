/*
HERTZ | Reporting | 070-build-audience-totals
Target: RPT_UI_AudiencePeriod
Action: Append
*/
SELECT
    p.RunID, p.PeriodKey,
    'M=' + m.MarketFilter + '|A=' + a.AudienceFilter + '|T=' + t.TierFilter AS ScopeKey,
    'TOTAL' AS RowKey,
    'TOTAL' AS RowType,
    CASE WHEN m.MarketFilter = 'ALL' THEN NULL ELSE m.MarketFilter END AS MarketCode,
    CASE WHEN t.TierFilter = 'ALL' THEN NULL ELSE t.TierFilter END AS MembershipTierCode,
    p.ClosingSnapshotDate AS SnapshotDate,
    CAST(NULL AS DATETIME) AS OpeningSnapshotDate,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'STORED' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS StoredCount,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'STORED' AND src.AudienceType = 'MEMBER' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS MemberCount,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'STORED' AND src.AudienceType = 'NON_MEMBER' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS NonMemberCount,
    CAST(COALESCE(SUM(CASE WHEN src.PopulationType = 'MARKETABLE' THEN src.ContactCount END), 0) AS DECIMAL(18,0)) AS MarketableCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningStoredCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningMemberCount,
    CAST(NULL AS DECIMAL(18,0)) AS OpeningNonMemberCount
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
    SELECT 'ALL' AS TierFilter
    UNION ALL SELECT 'RG'
    UNION ALL SELECT 'PC'
    UNION ALL SELECT 'FG'
    UNION ALL SELECT 'PL'
    UNION ALL SELECT 'NM'
    UNION ALL SELECT 'UNKNOWN'
) t
LEFT JOIN RPT_Snap_Audience src
    ON src.SnapshotDate = p.ClosingSnapshotDate
   AND (m.MarketFilter = 'ALL' OR src.MarketCode = m.MarketFilter)
   AND (a.AudienceFilter = 'ALL' OR src.AudienceType = a.AudienceFilter)
   AND (t.TierFilter = 'ALL' OR (src.AudienceType = 'MEMBER' AND src.MembershipTierCode = t.TierFilter))
WHERE r.DashboardKey = 'HERTZ_EMEA'
  AND r.Status = 'BUILDING'
  AND p.Area = 'AUDIENCE'
  AND p.ReasonCode = 'DAILY_BUILD'
  AND (a.AudienceFilter <> 'NON_MEMBER' OR t.TierFilter = 'ALL')
GROUP BY p.RunID, p.PeriodKey, p.ClosingSnapshotDate,
    m.MarketFilter, a.AudienceFilter, t.TierFilter
