SELECT
    jb.JobID,
    ISNULL(s.Sends, 0) AS Sends,
    ISNULL(s.Sends, 0) - ISNULL(b.Bounces, 0) AS Delivered,
    ISNULL(b.Bounces, 0) AS Bounces,
    ISNULL(o.UniqueOpens, 0) AS UniqueOpens,
    ISNULL(o.TotalOpens, 0) AS TotalOpens,
    ISNULL(c.UniqueClicks, 0) AS UniqueClicks,
    ISNULL(c.TotalClicks, 0) AS TotalClicks,
    ISNULL(u.Unsubs, 0) AS Unsubscribes,
    ISNULL(x.Complaints, 0) AS Complaints,
    CAST(ISNULL(b.Bounces, 0) AS DECIMAL(18,6)) / NULLIF(s.Sends, 0) AS BounceRate,
    CAST(ISNULL(o.UniqueOpens, 0) AS DECIMAL(18,6)) / NULLIF(s.Sends - ISNULL(b.Bounces, 0), 0) AS OpenRate,
    CAST(ISNULL(c.UniqueClicks, 0) AS DECIMAL(18,6)) / NULLIF(s.Sends - ISNULL(b.Bounces, 0), 0) AS ClickRate,
    CAST(ISNULL(c.UniqueClicks, 0) AS DECIMAL(18,6)) / NULLIF(o.UniqueOpens, 0) AS ClickToOpenRate,
    CAST(ISNULL(u.Unsubs, 0) AS DECIMAL(18,6)) / NULLIF(s.Sends - ISNULL(b.Bounces, 0), 0) AS UnsubRate,
    CAST(ISNULL(x.Complaints, 0) AS DECIMAL(18,6)) / NULLIF(s.Sends - ISNULL(b.Bounces, 0), 0) AS ComplaintRate,
    GETDATE() AS LastRecalculated
FROM _Job AS jb
LEFT JOIN (
    SELECT snt.JobID, COUNT(*) AS Sends
    FROM _Sent AS snt
    WHERE snt.EventDate > DATEADD(DAY, -46, GETDATE())
    GROUP BY snt.JobID
) AS s ON s.JobID = jb.JobID
LEFT JOIN (
    SELECT opn.JobID,
           SUM(CASE WHEN opn.IsUnique = 1 THEN 1 ELSE 0 END) AS UniqueOpens,
           COUNT(*) AS TotalOpens
    FROM _Open AS opn
    WHERE opn.EventDate > DATEADD(DAY, -46, GETDATE())
    GROUP BY opn.JobID
) AS o ON o.JobID = jb.JobID
LEFT JOIN (
    SELECT clk.JobID,
           SUM(CASE WHEN clk.IsUnique = 1 THEN 1 ELSE 0 END) AS UniqueClicks,
           COUNT(*) AS TotalClicks
    FROM _Click AS clk
    WHERE clk.EventDate > DATEADD(DAY, -46, GETDATE())
    GROUP BY clk.JobID
) AS c ON c.JobID = jb.JobID
LEFT JOIN (
    SELECT bnc.JobID,
           SUM(CASE WHEN bnc.IsUnique = 1 THEN 1 ELSE 0 END) AS Bounces
    FROM _Bounce AS bnc
    WHERE bnc.EventDate > DATEADD(DAY, -46, GETDATE())
    GROUP BY bnc.JobID
) AS b ON b.JobID = jb.JobID
LEFT JOIN (
    SELECT uns.JobID,
           SUM(CASE WHEN uns.IsUnique = 1 THEN 1 ELSE 0 END) AS Unsubs
    FROM _Unsubscribe AS uns
    WHERE uns.EventDate > DATEADD(DAY, -46, GETDATE())
    GROUP BY uns.JobID
) AS u ON u.JobID = jb.JobID
LEFT JOIN (
    SELECT cmp.JobID,
           SUM(CASE WHEN cmp.IsUnique = 1 THEN 1 ELSE 0 END) AS Complaints
    FROM _Complaint AS cmp
    WHERE cmp.EventDate > DATEADD(DAY, -46, GETDATE())
    GROUP BY cmp.JobID
) AS x ON x.JobID = jb.JobID
WHERE jb.PickupTime > DATEADD(DAY, -45, GETDATE())
