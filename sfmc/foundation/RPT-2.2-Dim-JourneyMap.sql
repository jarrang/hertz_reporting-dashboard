SELECT
    d.JourneyActivityObjectID,
    d.ActivityName,
    d.ActivityType,
    d.JourneyID,
    d.JourneyName,
    d.VersionNumber,
    d.JourneyStatus
FROM (
    SELECT
        ja.JourneyActivityObjectID,
        ja.ActivityName,
        ja.ActivityType,
        j.JourneyID,
        j.JourneyName,
        j.VersionNumber,
        j.JourneyStatus,
        ROW_NUMBER() OVER (
            PARTITION BY ja.JourneyActivityObjectID
            ORDER BY j.VersionNumber DESC
        ) AS rn
    FROM _JourneyActivity AS ja
    INNER JOIN _Journey AS j ON j.VersionID = ja.VersionID
    WHERE ja.JourneyActivityObjectID IS NOT NULL
) AS d
WHERE d.rn = 1
