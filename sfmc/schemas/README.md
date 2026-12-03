# SFMC Data Extension schema register

The December captures cover the dashboard, GA4 and principal warehouse dependencies. Use [data-extensions.csv](data-extensions.csv) for DE names, folders and external keys, and [fields.csv](fields.csv) for the ordered field definitions. The register contains schema metadata only.

The **PropertiesEvidence** column distinguishes fields visible in the Properties screen from fields supplied in the pasted lists. The paste lost the checkbox values, so settings outside the visible part of each table are marked **Unverified**. **None shown** means the visible Default Value cell was blank. A few external keys are carried over from the [October reference](../reference/2026-10-08/Hertz-Reporting-Dashboard-Reference.md#confirmed-de-locations-and-identifiers) and marked accordingly. Live retention settings remain unverified.

## Restore checks

- The `RPT_UI_Period` screenshot shows the **Nullable** boxes clear for `PriorPeriodKey`, `PriorStart` and `PriorEndExclusive`. The live registration script supplies nulls for those fields. Verify the settings before recreating this DE. Confirm `OpeningSnapshotDate` and `ClosingSnapshotDate` too, as they are outside the visible portion of the screenshot.
- Capture the lower field properties for `RPT_UI_Campaign`, `RPT_UI_EmailInsight`, `RPT_Dim_Job` and `RPT_Agg_JobSummary`. GA4 metrics and some insight fields can be absent in the SQL results. Confirm the live nullable flags before restoring.
- Confirm the field flags for `RPT_UI_Run`, `RPT_UI_JobStage`, `RPT_UI_EmailPeriod`, `RPT_UI_AudiencePeriod` and `RPT_UI_AcquisitionPeriod` using their live Properties screens.
- The warehouse targets still missing live field definitions are the six `RPT_Event_*` DEs, `RPT_Dim_JourneyMap`, `RPT_Agg_LinkPerformance`, `RPT_Sub_Engagement`, `RPT_Snap_Database`, `RPT_Snap_Persona` and `RPT_Alert_Log`. Confirm the two marketable staging schemas against the [original setup](../reference/2026-10-08/foundation/README.md#two-new-reporting-data-extensions). `RPT_Snap_Segment` is visible in the Foundation folder with no writer identified in the supplied workflow.

Keep the checked-in schema separate from live reporting records. Historical data recovery needs access-controlled exports of any SFMC or Sheets data that must be recoverable.
