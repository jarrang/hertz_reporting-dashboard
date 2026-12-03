# Daily Warehouse Refresh

**RPT - Daily Warehouse Refresh** is scheduled daily at **07:15 UK time**. The supplied workflow shows 19 SQL activities in 11 steps. Activities with the same step number belong in the same step. Leave the two marketable staging queries in separate sequential steps after the stored snapshot.

The SQL comes from the supplied live activities, with paste escaping and formatting normalised. The five audience and acquisition queries match the checked-in source under the [October reference](../reference/2026-10-08/foundation/). Validate each query in SFMC before using it for a restore. All activities below are in **Query / Jarrang / Reporting / Reporting Foundation**.

| Step | SFMC activity | Target DE | Action | External key |
| --- | --- | --- | --- | --- |
| 1 | [RPT - 1.1 - Extract - Sent](RPT-1.1-Extract-Sent.sql) | RPT_Event_Sent | Update | 8D21E6E1-6107-411A-9B1D-EBDEF2CEC557 |
| 1 | [RPT - 1.2 - Extract - Open](RPT-1.2-Extract-Open.sql) | RPT_Event_Open | Update | 1FDD86B3-862B-4CFD-8C9D-00ECBFF52E02 |
| 1 | [RPT - 1.3 - Extract - Click](RPT-1.3-Extract-Click.sql) | RPT_Event_Click | Update | EF36FBF9-F037-4EE2-873A-E591A1A83CB6 |
| 1 | [RPT - 1.4 - Extract - Bounce](RPT-1.4-Extract-Bounce.sql) | RPT_Event_Bounce | Update | 0A621E8E-5505-4E60-8BEB-5A8A532225B5 |
| 1 | [RPT - 1.5 - Extract - Unsub](RPT-1.5-Extract-Unsub.sql) | RPT_Event_Unsub | Update | EA77A6D4-C2A5-45CC-970B-2678C6FFF5DF |
| 1 | [RPT - 1.6 - Extract - Complaint](RPT-1.6-Extract-Complaint.sql) | RPT_Event_Complaint | Update | 69D686CD-44A0-457C-B720-E0D18C6B8155 |
| 2 | [RPT - 2.1 - Dim - Job](RPT-2.1-Dim-Job.sql) | RPT_Dim_Job | Update | 786D055A-4C0A-4BCE-972E-FA0AA5001C53 |
| 2 | [RPT - 2.2 - Dim - JourneyMap](RPT-2.2-Dim-JourneyMap.sql) | RPT_Dim_JourneyMap | Update | DBFE7449-DF42-4075-A889-7FA982949D35 |
| 3 | [RPT - 3.1 - Agg - JobSummary](RPT-3.1-Agg-JobSummary.sql) | RPT_Agg_JobSummary | Update | CC89D696-8056-449C-A393-50E6CF42864E |
| 4 | [RPT - 3.2 - Agg - LinkPerformance](RPT-3.2-Agg-LinkPerformance.sql) | RPT_Agg_LinkPerformance | Update | B220E63F-477A-4C4A-B6B8-9B53A0A191DE |
| 4 | [RPT - 4.1 - Sub - Engagement](RPT-4.1-Sub-Engagement.sql) | RPT_Sub_Engagement | Overwrite | 93237EF2-AABD-4202-BC23-394E2968EE6D |
| 5 | [RPT - 5.2 - Snap - Database](RPT-5.2-Snap-Database.sql) | RPT_Snap_Database | Update | 8C2A081A-1FB6-4D43-82EF-D3D7C8EDBDBF |
| 5 | [RPT - 5.4 - Snap - Persona](RPT-5.4-Snap-Persona.sql) | RPT_Snap_Persona | Update | 7F68F24A-FF2B-4FDB-A5DF-90455DACEC49 |
| 6 | [RPT - 5.5 - Snap - Audience - Stored](RPT-5.5-Snap-Audience-Stored.sql) | RPT_Snap_Audience | Update | rpt_q_5_5_snap_audience_stored |
| 7 | [5.6a - Stage Marketable Candidates](RPT-5.6a-Stage-Marketable-Candidates.sql) | RPT_Stage_MarketableCandidate | Overwrite | 651C3394-7815-4876-8E37-2857EC6C1AEC |
| 8 | [5.6b - Stage Marketable Active Keys](RPT-5.6b-Stage-Marketable-Active-Keys.sql) | RPT_Stage_MarketableActiveKey | Overwrite | 4930823D-9AB9-42EC-AE39-BE20D8C44C0C |
| 9 | [RPT - 5.6 - Snap - Audience - Marketable](RPT-5.6-Snap-Audience-Marketable.sql) | RPT_Snap_Audience | Update | rpt_q_5_6_snap_audience_marketable |
| 10 | [RPT - 5.7 - Agg - Audience Acquisition](RPT-5.7-Agg-Audience-Acquisition.sql) | RPT_Agg_AudienceAcquisition | Update | 7CD5FFF3-5AA2-497D-AB86-C50AB385B42B |
| 11 | [RPT - 6.1 - Alert - AutomationHealth](RPT-6.1-Alert-AutomationHealth.sql) | RPT_Alert_Log | Overwrite | 66385CF0-B4C8-407E-9291-9B338275A736 |

The workflow view supplied shows steps 1–10 and a total of 19 activities in 11 steps. Step 11 in this register is based on the additional supplied AutomationHealth activity.

The last query writes warehouse activity errors and slow runs to `RPT_Alert_Log`. The separate [Reporting Health Monitor](../monitoring/README.md) checks the availability and freshness of the reporting output and uses `RPT_Reporting_HealthLog`.
