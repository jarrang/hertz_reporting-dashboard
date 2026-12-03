/* 5.6 | Publish marketable audience snapshot
Target: RPT_Snap_Audience | Action: Update
Run only after successful 5.6a and 5.6b in this refresh.
NULL-key stored-group seeds emit zero when no records in a group are eligible.
*/
SELECT
    CONVERT(DATE, GETDATE()) AS SnapshotDate,
    'MARKETABLE' AS PopulationType,
    a.MarketCode,
    a.AudienceType,
    a.MembershipTierCode,
    SUM(CASE
        WHEN k.SubscriberKey IS NOT NULL THEN CAST(1 AS DECIMAL(18,0))
        ELSE CAST(0 AS DECIMAL(18,0))
    END) AS ContactCount,
    GETDATE() AS CapturedAt,
    'HERTZ_EMEA_V1' AS DefinitionVersion
FROM RPT_Stage_MarketableCandidate a
LEFT JOIN RPT_Stage_MarketableActiveKey k
    ON a.SubscriberKey = k.SubscriberKey
GROUP BY
    a.MarketCode,
    a.AudienceType,
    a.MembershipTierCode
