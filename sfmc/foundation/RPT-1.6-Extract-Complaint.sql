SELECT
    d.JobID,
    d.ListID,
    d.BatchID,
    d.SubscriberID,
    d.SubscriberKey,
    d.ComplaintDate,
    d.Domain
FROM (
    SELECT
        x.JobID,
        x.ListID,
        x.BatchID,
        x.SubscriberID,
        x.SubscriberKey,
        x.EventDate AS ComplaintDate,
        x.Domain,
        ROW_NUMBER() OVER (
            PARTITION BY x.JobID, x.ListID, x.BatchID, x.SubscriberID
            ORDER BY x.EventDate ASC
        ) AS rn
    FROM _Complaint AS x
    WHERE x.IsUnique = 1
      AND x.EventDate > DATEADD(DAY, -3, GETDATE())
) AS d
WHERE d.rn = 1
