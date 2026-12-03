SELECT
    s.SubscriberKey,
    MAX(s.SentDate) AS LastSentDate,
    MAX(o.FirstOpenDate) AS LastOpenDate,
    MAX(c.FirstClickDate) AS LastClickDate,
    COUNT(s.JobID) AS Sends365,
    SUM(CASE WHEN s.SentDate > DATEADD(DAY, -90, GETDATE()) THEN 1 ELSE 0 END) AS Sends90,
    COUNT(o.JobID) AS Opens365,
    SUM(CASE WHEN o.FirstOpenDate > DATEADD(DAY, -90, GETDATE()) THEN 1 ELSE 0 END) AS Opens90,
    COUNT(c.JobID) AS Clicks365,
    SUM(CASE WHEN c.FirstClickDate > DATEADD(DAY, -90, GETDATE()) THEN 1 ELSE 0 END) AS Clicks90
FROM RPT_Event_Sent AS s
LEFT JOIN RPT_Event_Open AS o
    ON o.JobID = s.JobID AND o.ListID = s.ListID
    AND o.BatchID = s.BatchID AND o.SubscriberID = s.SubscriberID
LEFT JOIN RPT_Event_Click AS c
    ON c.JobID = s.JobID AND c.ListID = s.ListID
    AND c.BatchID = s.BatchID AND c.SubscriberID = s.SubscriberID
WHERE s.SentDate > DATEADD(DAY, -365, GETDATE())
GROUP BY s.SubscriberKey
