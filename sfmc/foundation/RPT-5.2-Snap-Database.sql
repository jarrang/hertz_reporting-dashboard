SELECT
    CONVERT(DATE, GETDATE()) AS SnapshotDate,
    COUNT(*) AS TotalSubscribers,
    SUM(CASE WHEN sub.Status = 'active' THEN 1 ELSE 0 END) AS ActiveCount,
    SUM(CASE WHEN sub.Status = 'bounced' THEN 1 ELSE 0 END) AS BouncedCount,
    SUM(CASE WHEN sub.Status = 'held' THEN 1 ELSE 0 END) AS HeldCount,
    SUM(CASE WHEN sub.Status = 'unsubscribed' THEN 1 ELSE 0 END) AS UnsubscribedCount
FROM ENT._Subscribers AS sub
