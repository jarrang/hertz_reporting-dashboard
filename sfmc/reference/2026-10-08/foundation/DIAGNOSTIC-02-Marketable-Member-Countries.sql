SELECT
    a.CUST_CTRY_CD AS CountryCode,
    COUNT(*) AS RecordCount
FROM ent.scheck_EMEA_MEMBER_status_Active a
WHERE UPPER(LTRIM(RTRIM(a.CUST_CTRY_CD))) IN ('CZ','CS','SK')
GROUP BY a.CUST_CTRY_CD
