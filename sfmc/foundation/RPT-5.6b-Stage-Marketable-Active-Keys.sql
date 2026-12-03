/* 5.6b | Stage candidate keys active on publication list 146
Target: RPT_Stage_MarketableActiveKey | Action: Overwrite
One row per eligible key. Deduplicate only list matches, not source records.
*/
SELECT
    c.SubscriberKey
FROM ent._ListSubscribers c
INNER JOIN (
    SELECT SubscriberKey
    FROM RPT_Stage_MarketableCandidate
    WHERE SubscriberKey IS NOT NULL
    GROUP BY SubscriberKey
) a
    ON a.SubscriberKey = c.SubscriberKey
WHERE c.ListID = 146
  AND c.Status = 'active'
GROUP BY c.SubscriberKey
