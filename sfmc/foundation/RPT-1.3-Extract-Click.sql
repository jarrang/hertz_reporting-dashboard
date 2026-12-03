SELECT
    d.JobID,
    d.ListID,
    d.BatchID,
    d.SubscriberID,
    d.SubscriberKey,
    d.FirstClickDate,
    d.URL,
    d.LinkName
FROM (
    SELECT
        c.JobID,
        c.ListID,
        c.BatchID,
        c.SubscriberID,
        c.SubscriberKey,
        c.EventDate AS FirstClickDate,
        LEFT(c.URL, 400) AS URL,
        LEFT(c.LinkName, 200) AS LinkName,
        ROW_NUMBER() OVER (
            PARTITION BY c.JobID, c.ListID, c.BatchID, c.SubscriberID
            ORDER BY c.EventDate ASC
        ) AS rn
    FROM _Click AS c
    WHERE c.IsUnique = 1
      AND c.EventDate > DATEADD(DAY, -3, GETDATE())
) AS d
WHERE d.rn = 1
