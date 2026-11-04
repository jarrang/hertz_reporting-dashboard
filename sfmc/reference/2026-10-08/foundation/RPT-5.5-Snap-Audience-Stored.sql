SELECT
    CONVERT(DATE, GETDATE()) AS SnapshotDate,
    'STORED' AS PopulationType,
    CASE
        WHEN a.CUST_CTRY_CD = 'sv' THEN 'SE'
        WHEN a.CUST_CTRY_CD = 'cs' THEN 'CZ'
        ELSE UPPER(a.CUST_CTRY_CD)
    END AS MarketCode,
    CASE
        WHEN a.LYLTY_MEMBER_NUM IS NOT NULL THEN 'MEMBER'
        ELSE 'NON_MEMBER'
    END AS AudienceType,
    CASE
        WHEN a.LYLTY_MEMBER_NUM IS NULL THEN 'N/A'
        WHEN a.LYLTY_TIER_CD IS NULL OR LTRIM(RTRIM(a.LYLTY_TIER_CD)) = '' THEN 'UNKNOWN'
        ELSE UPPER(LTRIM(RTRIM(a.LYLTY_TIER_CD)))
    END AS MembershipTierCode,
    COUNT(*) AS ContactCount,
    GETDATE() AS CapturedAt,
    'HERTZ_EMEA_V1' AS DefinitionVersion
FROM ent.scheck a
WHERE a.BRAND = 'hertz'
  AND a.CUST_CTRY_CD IN ('fr','gb','de','it','es','nl','be','lu','se','sv','no','cz','cs','sk')
GROUP BY
    CASE
        WHEN a.CUST_CTRY_CD = 'sv' THEN 'SE'
        WHEN a.CUST_CTRY_CD = 'cs' THEN 'CZ'
        ELSE UPPER(a.CUST_CTRY_CD)
    END,
    CASE
        WHEN a.LYLTY_MEMBER_NUM IS NOT NULL THEN 'MEMBER'
        ELSE 'NON_MEMBER'
    END,
    CASE
        WHEN a.LYLTY_MEMBER_NUM IS NULL THEN 'N/A'
        WHEN a.LYLTY_TIER_CD IS NULL OR LTRIM(RTRIM(a.LYLTY_TIER_CD)) = '' THEN 'UNKNOWN'
        ELSE UPPER(LTRIM(RTRIM(a.LYLTY_TIER_CD)))
    END
