SELECT
    c.JobID,
    LEFT(c.URL, 400) AS URL,
    MAX(LEFT(c.LinkName, 200)) AS LinkName,
    SUM(CASE WHEN c.IsUnique = 1 THEN 1 ELSE 0 END) AS UniqueClicks,
    COUNT(*) AS TotalClicks
FROM _Click AS c
WHERE c.EventDate > DATEADD(DAY, -46, GETDATE())
GROUP BY c.JobID, LEFT(c.URL, 400)
