> Historical reference from the October package. See [the current source guide](../../README.md) before using it. Deployment statements and inline source below describe that package, not a fresh export of the live automation.

# Hertz reporting gateway deployment

Prepared 8 October 2026. Source ready; the four-page live rollout is pending.

Rob reported successful live checks for email PIN sign-in, the private header
connection, direct SFMC denial, wrong-key rejection and restored-key success.
The equivalent guarded overview pilot loaded and its filter changes stayed on
the gateway. Its wrong-key and direct-origin checks passed too.

Cloudflare's custom-domain panel reported no matching active zone for
`jarrang.com` in the current account. Use the tested Workers address for this
MVP. A Jarrang custom hostname can be added later without changing the
authentication design, once its zone is available. Adding a domain to an
account and changing its nameservers is a separate DNS change.

## What to deploy

| Component | File / configuration |
|---|---|
| Worker | `security/worker-reporting-gateway.js` |
| Worker Secret | `REPORT_ORIGIN_KEY` |
| Overview | `cloudpages/reporting-dashboard-index.html` |
| Campaigns | `cloudpages/reporting-dashboard-campaigns.html` |
| Database | `cloudpages/reporting-dashboard-database.html` |
| Audience health | `cloudpages/reporting-dashboard-audience-health.html` |

All four pages have the same private-key placeholder. There is no real key in
this package. The `RPT_UI_*` readers, report calculations and automation are
retained. No extra Data Extension, SQL change or API integration is required
for this security rollout.

## Routes

| Gateway path | SFMC origin |
|---|---|
| `/` | `https://pub.emails.hertz.com/reporting-dashboard-index` |
| `/campaigns` | `https://pub.emails.hertz.com/reporting-dashboard-campaigns` |
| `/database` | `https://pub.emails.hertz.com/reporting-dashboard-database` |
| `/audience-health` | `https://pub.emails.hertz.com/reporting-dashboard-audience-health` |

Gateway base: `https://hertz-reporting-gateway.jarrang-limited.workers.dev`

Confirm these four SFMC publication URLs before deploying the Worker. They are
the URLs recorded in the existing dashboard configuration. If a publication
URL differs, change only its fixed Worker map entry. CloudPage navigation must
continue to use the gateway paths above. The diagnostics URL used for the pilot
is not a production origin in this map.

## Deployment order

1. Export the currently published source of all four report pages as a backup.
   If a live page has edits absent from this package, reconcile them before
   publishing the supplied complete replacement.
2. Generate a separate production key on your Mac with `openssl rand -hex 32`.
   Store the 64 lowercase hex characters privately in your password manager.
   Keep the key out of chat, screenshots and committed source files.
3. In SFMC, paste each complete replacement into its corresponding existing
   report page. Replace `REPLACE_WITH_PRIVATE_GATEWAY_KEY` locally with
   the same production key in each page, keeping the surrounding quotes.
   Publish all four. Each original SFMC URL must now show only `Access denied`.
4. In the main Cloudflare dashboard, open Workers & Pages, then
   hertz-reporting-gateway > Settings > Variables and Secrets. Edit
   `REPORT_ORIGIN_KEY`, keeping its type **Secret**, to use the production key.
   Select Deploy. The old pilot will fail until its test key is restored or
   its source is retired; the production pages now use a different key.
5. In this Worker, select Edit code, replace all code with
   `security/worker-reporting-gateway.js`, then Deploy.
6. Keep the existing Worker-level Access protection set to **All traffic**.
   Keep the sole named-email Allow policy and One-time PIN login. The current
   application session is 8h; global session is Same as application timeout.
7. Open the gateway base in an authenticated browser session and test all four
   routes using the acceptance checks below.

Publishing the guarded pages before changing the Worker prevents a window in
which the gateway can expose an unguarded report. A brief period of denied or
unavailable reporting is expected while the two sides are being switched.

## Acceptance checks

- All four pages load for an approved user. Bookmarked subpages work.
- Period, market, audience, stage and tier controls behave correctly on their
  relevant pages. Pagination, campaign details and available CSV exports work.
- All navigation and filter URLs remain on the gateway.
- Every original SFMC report URL shows only `Access denied`. Its page source
  contains no report JSON. A denial may still have HTTP status 200 in SFMC.
- Temporarily change one hex character of the Worker Secret, Deploy and test
  all four routes. Each must return `Reporting unavailable` with no reporting
  data. Restore the original production key and Deploy; all four load again.
- An unknown route returns `Not found`. An unknown, invalid or duplicate
  filter returns `Invalid filters`; caller-supplied keys are not authentication.
- Close all private windows, then open a fresh private session. A reporting
  route must require login. Private windows opened simultaneously can share
  cookies and therefore are not independent signed-out tests.
- Use an email you control that is absent from the allowlist: no report access
  is granted. The OTP screen may claim a code was emailed even for a blocked
  address. This is not evidence that the user is allowed.
- Removing a user requires both removing their Allow policy email and revoking
  their existing Access session. Verify access is removed.
- Worker previews have Access protection too. Any later custom hostname must
  also require authentication; test it before sharing that address.
- Report responses use no-store and deny framing. Keys do not appear in the
  browser response, page source or URL.

## Retire the pilot and older endpoints

After acceptance, unpublish the pilot at the diagnostics URL and remove
`SFMC_PILOT_URL` and `SFMC_TEST_URL` from the Worker's Variables and Secrets.
The final Worker has no `/pilot` or `/connection-test` endpoint.

Review older `/config`, `/data-access` and diagnostics CloudPages in the
reporting collection. The current four standalone pages do not use separate
config or data-access CloudPages. Any older published endpoint that returns
report data must be guarded or unpublished if unused. These source files do
not by themselves secure a separate legacy endpoint.

## Operation

Keep one named owner for the Worker, approved-viewer list and SFMC page source.
Rotate the key after suspected disclosure, coordinating the Worker Secret and
all four server-side guards. A mismatch denies access.

For emergency rollback, deny gateway access and unpublish affected pages.
Do not restore static authorisation 1 or remove the guard to restore service.

For a future custom domain, first make the chosen Jarrang zone available in
Cloudflare through the appropriate DNS change. Add the unused hostname under
Worker > Settings > Domains & Routes > Add > Custom Domain. Update the gateway
base in each page's CONFIG.urls and static navigation links, republish, and
recheck Access on both the custom hostname and alternate Worker URLs.

The source uses one server-side key check per CloudPage request. Verification
precedes all reporting lookups; the browser receives only authorised output.
The Worker uses verified `ctx.access` identity, fixed HTTPS origins, GET only,
bounded allowlisted query values, fresh upstream headers and manual redirects.
It forwards no visitor cookies or Access token and relays no SFMC cookies.
The matching JSON authorisation marker and expected report view are checked
before report HTML is returned. This marker contains no credential.

The comparison visits all 64 key characters. No platform-level constant-time
guarantee is asserted. Both layers set no-store and deny framing. CSP is limited
to frame-ancestors so the existing inline scripts and styles remain usable.

## Local verification

Forty complete server-script cases and 80 Worker cases passed. Denied
requests performed zero reporting DE reads. All four report readers are
byte-identical to their pre-security source. The existing overview fixture
checks passed for 351 prepared period/filter combinations. Automation and
foundation files are byte-identical to the previous package. Live four-page
deployment and the acceptance checks above remain pending.

## References

- https://developers.cloudflare.com/workers/configuration/cloudflare-access/
- https://developers.cloudflare.com/workers/configuration/secrets/
- https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
- https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/
- https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/ssjs_platformHTTPPropertyGetRequestHeader.html
- https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/ssjs_syntaxGuide.html
