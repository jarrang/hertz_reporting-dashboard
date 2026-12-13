// Activity 060 publishes one ordered page at a time. Run and filters must match the total.
if (requiredCount(total.CampaignPageCount) !== Math.ceil(payload.total.CampaignCount / 25)) {
  fail('INVALID_PAGE_COUNT');
}
payload.campaigns = transform(pageRows(config.de.campaign, emailScope, null, payload.total.CampaignCount), campaignRow);
