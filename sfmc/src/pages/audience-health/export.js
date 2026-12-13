function exportRows(data = report) {
  const context = exportContext(data);
  const a = data.audienceTotal,
    p = data.pagination,
    total = data.acquisitionTotal;
  return [
    [
      ...contextHead,
      'Row type',
      'Snapshot date',
      'Stored',
      'Marketable',
      'Non-marketable',
      'New stored records',
      'Source system',
      'Source code',
      'Share %',
      'Source page',
      'Source pages'
    ],
    [
      ...context,
      'TOTAL',
      a.SnapshotDate,
      a.StoredCount,
      a.MarketableCount,
      nonMarketable(a),
      total.SubscriberCount,
      '',
      '',
      '',
      p.page,
      p.pages
    ],
    ...data.sources.map(r => [
      ...context,
      'SOURCE',
      a.SnapshotDate,
      '',
      '',
      '',
      r.SubscriberCount,
      r.SourceSystem,
      r.SourceCode,
      percentage(ratio(r.SubscriberCount, total.SubscriberCount)),
      p.page,
      p.pages
    ])
  ];
}
