SELECT
    d.JobID,
    d.ListID,
    d.BatchID,
    d.SubscriberID,
    d.SubscriberKey,
    d.UnsubDate
FROM (
    SELECT
        u.JobID,
        u.ListID,
        u.BatchID,
        u.SubscriberID,
        u.SubscriberKey,
        u.EventDate AS UnsubDate,
        ROW_NUMBER() OVER (
            PARTITION BY u.JobID, u.ListID, u.BatchID, u.SubscriberID
            ORDER BY u.EventDate ASC
        ) AS rn
    FROM _Unsubscribe AS u
    WHERE u.IsUnique = 1
      AND u.EventDate > DATEADD(DAY, -3, GETDATE())
) AS d
WHERE d.rn = 1
