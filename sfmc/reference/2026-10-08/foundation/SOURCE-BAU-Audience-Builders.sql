/* Supplied by Rob on 7 October 2026. Evidence only; these are NOT
replacement queries. Existing sending audiences still exclude CZ/CS/SK.
All four original activities use Overwrite. */

/* scheck_EMEA_NON_prefilter
External key: A68F23FB-CA4C-48FA-A7A2-4DF73A32AFE2
Target: scheck_EMEA_NON_prefilter */
SELECT a.*
FROM ent.scheck a
WHERE a.BRAND = 'hertz'
  AND a.LYLTY_MEMBER_NUM IS NULL
  AND a.EMAIL_OPT_IN = 1
  AND a.EMAIL_OPT_OUT = 0
  AND a.CUST_CTRY_CD IN ('fr','gb','de','it','es','nl','be','lu','se','sv','no')

/* scheck_EMEA_MEMBER_prefilter
External key: 8079EEB9-342A-4E64-A50D-7C02511BE41F
Target: scheck_EMEA_MEMBER_prefilter */
SELECT a.*
FROM ent.scheck a
WHERE a.BRAND = 'hertz'
  AND a.LYLTY_MEMBER_NUM IS NOT NULL
  AND a.EMAIL_OPT_IN = 1
  AND a.EMAIL_OPT_OUT = 0
  AND a.CUST_CTRY_CD IN ('fr','gb','de','it','es','nl','be','lu','se','sv','no')

/* scheck_EMEA_NON_status_Active
External key: F823B435-1C21-441B-A776-650F5FF49555
Target: scheck_EMEA_NON_status_Active */
SELECT a.*
FROM ent.scheck_EMEA_NON_prefilter a
INNER JOIN ent._ListSubscribers c
    ON a.CUST_EMAIL_ADDR = c.SubscriberKey
   AND c.ListID = '146'
   AND c.Status = 'active'

/* scheck_EMEA_MEMBER_status_Active
External key: FD2677A3-8214-4778-86E9-3504087D29C2
Target: scheck_EMEA_MEMBER_status_Active */
SELECT a.*
FROM ent.scheck_EMEA_MEMBER_prefilter a
INNER JOIN ent._ListSubscribers c
    ON a.CUST_EMAIL_ADDR = c.SubscriberKey
   AND c.ListID = '146'
   AND c.Status = 'active'
