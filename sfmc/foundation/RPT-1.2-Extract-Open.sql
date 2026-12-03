SELECT
    d.JobID,
    d.ListID,
    d.BatchID,
    d.SubscriberID,
    d.SubscriberKey,
    d.FirstOpenDate,
    d.Domain
FROM (
    SELECT
        o.JobID,
        o.ListID,
        o.BatchID,
        o.SubscriberID,
        o.SubscriberKey,
        o.EventDate AS FirstOpenDate,
        o.Domain,
        ROW_NUMBER() OVER (
            PARTITION BY o.JobID, o.ListID, o.BatchID, o.SubscriberID
            ORDER BY o.EventDate ASC
        ) AS rn
    FROM _Open AS o
    WHERE o.IsUnique = 1
      AND o.EventDate > DATEADD(DAY, -3, GETDATE())
) AS d
WHERE d.rn = 1
