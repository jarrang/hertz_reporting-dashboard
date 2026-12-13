// A partially built refresh may coexist with the last published run.
// Validate the definition of the latest READY run before looking up its periods.
var latest = read(config.de.run, 1, 'CompletedAt DESC, RunID DESC', [['DashboardKey', config.dashboard], ['Status', 'READY']]);
if (latest.length !== 1) {
  fail('NO_READY_RUN');
}

var run = latest[0];
if (String(run.DefinitionVersion) !== config.definition) {
  fail('DEFINITION_MISMATCH');
}

var runID = String(run.RunID);
var area = config.area;
var periods = read(config.de.period, 4, 'PeriodStart DESC, PeriodKey ASC', [['RunID', runID], ['Area', area]]);
if (periods.length !== 3) {
  fail('PERIODS_UNAVAILABLE');
}
