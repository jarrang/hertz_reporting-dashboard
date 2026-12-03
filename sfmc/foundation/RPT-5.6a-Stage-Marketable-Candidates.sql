/* 5.6a | Stage consent-eligible audience records
Target: RPT_Stage_MarketableCandidate | Action: Overwrite
Reporting-only stage. Preserve source-record counting, including duplicate emails.
NULL-key stored-group seeds enable zero counts without joining all stored records.
Run after successful 5.5 in the same refresh.
*/
SELECT
    a.CUST_EMAIL_ADDR AS SubscriberKey,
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
        WHEN a.LYLTY_TIER_CD IS NULL
          OR LTRIM(RTRIM(a.LYLTY_TIER_CD)) = '' THEN 'UNKNOWN'
        ELSE UPPER(LTRIM(RTRIM(a.LYLTY_TIER_CD)))
    END AS MembershipTierCode
FROM ent.scheck a
WHERE a.BRAND = 'hertz'
  AND a.EMAIL_OPT_IN = 1
  AND a.EMAIL_OPT_OUT = 0
  AND a.CUST_CTRY_CD IN (
      'fr','gb','de','it','es','nl','be','lu',
      'se','sv','no','cz','cs','sk'
  )

UNION ALL

SELECT
    CAST(NULL AS VARCHAR(254)) AS SubscriberKey,
    p.MarketCode,
    p.AudienceType,
    p.MembershipTierCode
FROM RPT_Snap_Audience p
WHERE p.PopulationType = 'STORED'
  AND p.SnapshotDate = CONVERT(DATE, GETDATE())
