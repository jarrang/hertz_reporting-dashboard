# Reporting Health Monitor

`010-check-reporting-health.ssjs.html` is the December version supplied for the separate **RPT - Reporting Health Monitor** automation. It uses the existing data extensions to check warehouse snapshot freshness, the latest READY run, the four pages' default reporting data, the GA4 ingest and promoted data, and the published GA4 rankings. It does not make CloudPage HTTP requests. The error log is the only write.

The script was supplied after `RPT_Reporting_HealthLog` was created. Confirm the saved script, actual schedule and live error notification before treating these as deployed settings.

| Setting | Intended value |
| --- | --- |
| Workflow | Single Script Activity named `010-check-reporting-health` |
| Schedule | Daily, 11:30 Europe/London, after the GA4 rankings refresh |
| Notifications | Automation Studio Activity → Notification Settings → Error, sent to the approved development mailbox |
| Health log | Standard, non-sendable DE named `RPT_Reporting_HealthLog`, same external key |
| Retention | 30 days on individual rows, subject to live verification |

| Field | Type | Primary key | Nullable |
| --- | --- | --- | --- |
| ErrorID | Text (36) | Yes | No |
| LoggedAt | Date | No | No |
| DashboardRunID | Text (36) | No | Yes |
| Details | Text (4000) | No | No |

A normal run should complete without creating a log row. In a paused monitor, use `testAlert = true` for one deliberate failure to verify its log row and email delivery, then restore `testAlert = false` and verify another normal run before activating the schedule.
