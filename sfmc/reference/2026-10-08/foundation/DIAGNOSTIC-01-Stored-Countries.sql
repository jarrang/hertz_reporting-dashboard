SELECT
    a.CUST_CTRY_CD AS CountryCode,
    COUNT(*) AS RecordCount
FROM ent.scheck a
WHERE a.BRAND = 'hertz'
  AND UPPER(LTRIM(RTRIM(a.CUST_CTRY_CD))) IN ('CZ','CS','SK')
GROUP BY a.CUST_CTRY_CD
