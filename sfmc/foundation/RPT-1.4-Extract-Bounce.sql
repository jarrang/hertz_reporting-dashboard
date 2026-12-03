SELECT
    d.JobID,
    d.ListID,
    d.BatchID,
    d.SubscriberID,
    d.SubscriberKey,
    d.BounceDate,
    d.BounceCategory,
    d.BounceSubcategory,
    d.BounceType,
    d.SMTPCode,
    d.SMTPBounceReason,
    d.Domain
FROM (
    SELECT
        b.JobID,
        b.ListID,
        b.BatchID,
        b.SubscriberID,
        b.SubscriberKey,
        b.EventDate AS BounceDate,
        b.BounceCategory,
        b.BounceSubcategory,
        b.BounceType,
        b.SMTPCode,
        LEFT(b.SMTPBounceReason, 4000) AS SMTPBounceReason,
        b.Domain,
        ROW_NUMBER() OVER (
            PARTITION BY b.JobID, b.ListID, b.BatchID, b.SubscriberID
            ORDER BY b.EventDate ASC
        ) AS rn
    FROM _Bounce AS b
    WHERE b.IsUnique = 1
      AND b.EventDate > DATEADD(DAY, -3, GETDATE())
) AS d
WHERE d.rn = 1
