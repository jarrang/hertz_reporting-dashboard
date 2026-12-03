SELECT
    d.JobID,
    d.ListID,
    d.BatchID,
    d.SubscriberID,
    d.SubscriberKey,
    d.SentDate,
    d.Domain,
    d.TriggeredSendCustomerKey,
    d.TriggererSendDefinitionObjectID
FROM (
    SELECT
        s.JobID,
        s.ListID,
        s.BatchID,
        s.SubscriberID,
        s.SubscriberKey,
        s.EventDate AS SentDate,
        s.Domain,
        s.TriggeredSendCustomerKey,
        s.TriggererSendDefinitionObjectID,
        ROW_NUMBER() OVER (
            PARTITION BY s.JobID, s.ListID, s.BatchID, s.SubscriberID
            ORDER BY s.EventDate ASC
        ) AS rn
    FROM _Sent AS s
    WHERE s.EventDate > DATEADD(DAY, -3, GETDATE())
) AS d
WHERE d.rn = 1
