// Gross additions to the stored database. Opt-in status is a separate measure.
var acquisitionScope = 'M=' + market + '|A=' + audience;
var at = one(config.de.acquisition, 'RowKey ASC', scoped(acquisitionScope, [['RowKey', 'TOTAL']]));
payload.acquisitionTotal = {
  SubscriberCount: count(at.SubscriberCount),
  SourceCount: requiredCount(at.SourceCount)
};
payload.sources = transform(pageRows(config.de.acquisition, acquisitionScope, 'SOURCE', payload.acquisitionTotal.SourceCount), function (r) {
  return {
    SourceSystem: String(r.SourceSystem || ''),
    SourceCode: String(r.SourceCode || ''),
    SubscriberCount: count(r.SubscriberCount)
  };
});
