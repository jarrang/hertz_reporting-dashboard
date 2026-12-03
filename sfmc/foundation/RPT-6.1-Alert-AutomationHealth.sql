SELECT
    CONVERT(DATE, GETDATE()) AS CheckDate,
    'AUTOMATION_HEALTH' AS AlertType,
    aai.AutomationName,
    aai.ActivityName,
    aai.ActivityInstanceStatus AS Status,
    DATEDIFF(MINUTE, aai.ActivityInstanceStartTime_UTC, aai.ActivityInstanceEndTime_UTC) AS RunMinutes,
    LEFT(aai.ActivityInstanceStatusDetails, 4000) AS Details
FROM _AutomationActivityInstance AS aai
WHERE aai.ActivityInstanceStartTime_UTC > DATEADD(DAY, -1, GETUTCDATE())
  AND (aai.ActivityInstanceStatus = 'Error'
       OR DATEDIFF(MINUTE, aai.ActivityInstanceStartTime_UTC, aai.ActivityInstanceEndTime_UTC) > 20)
