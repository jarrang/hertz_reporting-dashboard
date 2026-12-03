SELECT
    j.JobID,
    j.EmailID,
    LEFT(j.EmailName, 200) AS EmailName,
    LEFT(j.EmailSubject, 300) AS EmailSubject,
    j.FromName,
    j.FromEmail,
    j.SchedTime,
    j.PickupTime,
    j.DeliveredTime,
    j.JobStatus,
    j.SendType,
    j.SendClassification,
    LEFT(j.Category, 200) AS Category,
    j.TriggeredSendCustomerKey,
    j.TriggererSendDefinitionObjectID
FROM _Job AS j
WHERE j.CreatedDate > DATEADD(DAY, -35, GETDATE())
