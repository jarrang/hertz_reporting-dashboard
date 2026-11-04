/*
HERTZ | Reporting | 030-stage-hertz-email-jobs
Target: RPT_UI_JobStage
Action: Overwrite
*/
SELECT
    x.JobID,
    x.ReportingName AS EmailName,
    x.SendDate,
    CASE
        WHEN CHARINDEX('_EUGB_', UPPER(x.ReportingName)) > 0
          OR CHARINDEX('_EUUK_', UPPER(x.ReportingName)) > 0 THEN 'GB'
        WHEN CHARINDEX('_EUFR_', UPPER(x.ReportingName)) > 0 THEN 'FR'
        WHEN CHARINDEX('_EUDE_', UPPER(x.ReportingName)) > 0 THEN 'DE'
        WHEN CHARINDEX('_EUIT_', UPPER(x.ReportingName)) > 0 THEN 'IT'
        WHEN CHARINDEX('_EUES_', UPPER(x.ReportingName)) > 0 THEN 'ES'
        WHEN CHARINDEX('_EUNL_', UPPER(x.ReportingName)) > 0 THEN 'NL'
        WHEN CHARINDEX('_EUBE_', UPPER(x.ReportingName)) > 0 THEN 'BE'
        WHEN CHARINDEX('_EULU_', UPPER(x.ReportingName)) > 0 THEN 'LU'
        WHEN CHARINDEX('_EUNO_', UPPER(x.ReportingName)) > 0 THEN 'NO'
        WHEN CHARINDEX('_EUSE_', UPPER(x.ReportingName)) > 0
          OR CHARINDEX('_EUSV_', UPPER(x.ReportingName)) > 0 THEN 'SE'
        WHEN CHARINDEX('_EUCZ_', UPPER(x.ReportingName)) > 0 THEN 'CZ'
        WHEN CHARINDEX('_EUSK_', UPPER(x.ReportingName)) > 0 THEN 'SK'
        ELSE 'UNKNOWN'
    END AS MarketCode,
    CASE
        WHEN CHARINDEX('_GPR_', UPPER(x.ReportingName)) > 0 THEN 'MEMBER'
        WHEN CHARINDEX('_NON_', UPPER(x.ReportingName)) > 0 THEN 'NON_MEMBER'
        ELSE 'UNKNOWN'
    END AS AudienceType,
    CASE
        WHEN (CHARINDEX('_PNT_', UPPER(x.ReportingName)) > 0
           OR CHARINDEX('_RM_', UPPER(x.ReportingName)) > 0)
         AND CHARINDEX('TRANSACTIONAL', UPPER(COALESCE(x.SendClassification, ''))) = 0
         AND CHARINDEX('_EMAIL_TXN_', UPPER(x.ReportingName)) = 0
        THEN 'BAU'
        ELSE 'UNKNOWN'
    END AS SendKind,
    CASE
        WHEN CHARINDEX('_PNT_', UPPER(x.ReportingName)) > 0 THEN 'PNT'
        WHEN CHARINDEX('_RM_', UPPER(x.ReportingName)) > 0 THEN 'RM'
        ELSE 'UNKNOWN'
    END AS SendStage,
    CAST(NULL AS VARCHAR(50)) AS JourneyID,
    CAST(x.TriggererSendDefinitionObjectID AS VARCHAR(50)) AS ActivityID,
    CASE WHEN s.JobID IS NULL THEN 0 ELSE 1 END AS HasSummary,
    s.LastRecalculated,
    CAST(s.Sends AS DECIMAL(18,0)) AS Sends,
    CAST(s.Delivered AS DECIMAL(18,0)) AS Delivered,
    CAST(s.Bounces AS DECIMAL(18,0)) AS Bounces,
    CAST(s.UniqueOpens AS DECIMAL(18,0)) AS UniqueOpens,
    CAST(s.UniqueClicks AS DECIMAL(18,0)) AS UniqueClicks,
    CAST(s.Unsubscribes AS DECIMAL(18,0)) AS Unsubscribes,
    CAST(s.Complaints AS DECIMAL(18,0)) AS Complaints
FROM (
    SELECT
        j.JobID,
        COALESCE(NULLIF(ja.ActivityName, ''), j.EmailName) AS ReportingName,
        COALESCE(j.PickupTime, j.DeliveredTime) AS SendDate,
        j.SendClassification,
        j.TriggererSendDefinitionObjectID
    FROM RPT_Dim_Job j
    LEFT JOIN (
        SELECT JourneyActivityObjectID, MAX(ActivityName) AS ActivityName
        FROM _JourneyActivity
        GROUP BY JourneyActivityObjectID
    ) ja
        ON j.TriggererSendDefinitionObjectID = ja.JourneyActivityObjectID
    WHERE j.EmailName IS NOT NULL
      AND CHARINDEX('_H_EU', UPPER(j.EmailName)) > 0
) x
LEFT JOIN RPT_Agg_JobSummary s ON s.JobID = x.JobID
