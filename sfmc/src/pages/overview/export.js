function exportRows(data = report) {
  const context = exportContext(data);
  return [[...contextHead, ...METRICS.map(m => m[0])], [...context, ...emailValues(data.total)]];
}
