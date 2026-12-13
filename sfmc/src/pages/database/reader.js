// Stored member counts cannot substitute for missing marketable counts.
var marketLimit = config.markets.length - 1;
var marketRows = market === 'ALL' ? read(config.de.audience, marketLimit + 1, 'MarketCode ASC', scoped(audienceScope, [['RowType', 'MARKET']])) : [];
var tierRows = tier === 'ALL' && audience !== 'NON_MEMBER' ? read(config.de.audience, 7, 'MembershipTierCode ASC', scoped(audienceScope, [['RowType', 'TIER']])) : [];
var snapshots = read(config.de.audience, 13, 'SnapshotDate ASC', scoped(audienceScope, [['RowType', 'MONTH']]));
if (marketRows.length > marketLimit || tierRows.length > 6 || snapshots.length > 12) {
  fail('ROW_BUDGET');
}
payload.markets = transform(marketRows, audienceRow);
payload.tiers = transform(tierRows, audienceRow);
payload.snapshots = transform(snapshots, audienceRow);
/* Composition uses prepared totals from the same published run and period.
   MemberCount / NonMemberCount on an audience row describe STORED records. */
payload.marketableComposition = {
  MemberCount: null,
  NonMemberCount: null
};
if (payload.audienceTotal.MarketableCount !== null) {
  if (audience === 'NON_MEMBER') {
    payload.marketableComposition = {
      MemberCount: 0,
      NonMemberCount: payload.audienceTotal.MarketableCount
    };
  } else if (audience === 'MEMBER' || tier !== 'ALL') {
    payload.marketableComposition = {
      MemberCount: payload.audienceTotal.MarketableCount,
      NonMemberCount: 0
    };
  } else if (payload.audienceTotal.MarketableCount === 0) {
    payload.marketableComposition = {
      MemberCount: 0,
      NonMemberCount: 0
    };
  } else {
    try {
      var memberScope = 'M=' + market + '|A=MEMBER|T=ALL';
      var nonMemberScope = 'M=' + market + '|A=NON_MEMBER|T=ALL';
      var marketableMembers = requiredCount(one(config.de.audience, 'RowKey ASC', scoped(memberScope, [['RowKey', 'TOTAL']])).MarketableCount);
      var marketableNonMembers = requiredCount(one(config.de.audience, 'RowKey ASC', scoped(nonMemberScope, [['RowKey', 'TOTAL']])).MarketableCount);
      if (marketableMembers + marketableNonMembers !== payload.audienceTotal.MarketableCount) {
        fail('COMPOSITION_UNAVAILABLE');
      }
      payload.marketableComposition = {
        MemberCount: marketableMembers,
        NonMemberCount: marketableNonMembers
      };
    } catch (compositionError) {
      note('database.composition', 'COMPOSITION_UNAVAILABLE');
      /* Missing or inconsistent composition must never become a stored-count fallback. */
      payload.marketableComposition = {
        MemberCount: null,
        NonMemberCount: null
      };
    }
  }
}
