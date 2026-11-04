SELECT
    s.SnapshotDate,
    s.MarketCode,
    s.PopulationType,
    s.AudienceType,
    SUM(s.ContactCount) AS ContactCount
FROM RPT_Snap_Audience s
WHERE s.MarketCode IN ('CZ','SK')
  AND s.SnapshotDate = (
      SELECT MAX(x.SnapshotDate)
      FROM RPT_Snap_Audience x
      WHERE x.PopulationType = 'STORED'
  )
GROUP BY
    s.SnapshotDate,
    s.MarketCode,
    s.PopulationType,
    s.AudienceType
