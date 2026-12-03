SELECT
    CONVERT(DATE, GETDATE()) AS SnapshotDate,
    LEFT(ISNULL(ees.EmailEngagementPersona, 'Unassigned'), 50) AS Persona,
    COUNT(*) AS Contacts
FROM [Einstein_MC_Predictive_Scores] AS ees
GROUP BY LEFT(ISNULL(ees.EmailEngagementPersona, 'Unassigned'), 50)
