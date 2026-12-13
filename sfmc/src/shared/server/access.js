// Keep the placeholder in source. The private deployment copy supplies the gateway value.
Platform.Load('Core', '1');
/* Verify the gateway key before any presentation-DE lookup. */
var hertzGatewayExpected = 'REPLACE_WITH_PRIVATE_GATEWAY_KEY';
var hertzGatewayAuthorised = false;
try {
  var hertzGatewaySupplied = String(Platform.Request.GetRequestHeader('X-Jarrang-Report-Key') || '');
  if (/^[0-9a-f]{64}$/.test(hertzGatewayExpected) && /^[0-9a-f]{64}$/.test(hertzGatewaySupplied)) {
    var hertzGatewayDifference = 0;
    for (var hertzGatewayIndex = 0; hertzGatewayIndex < 64; hertzGatewayIndex++) {
      hertzGatewayDifference |= hertzGatewayExpected.charCodeAt(hertzGatewayIndex) ^ hertzGatewaySupplied.charCodeAt(hertzGatewayIndex);
    }
    hertzGatewayAuthorised = hertzGatewayDifference === 0;
  }
} catch (hertzGatewayError) {
  hertzGatewayAuthorised = false;
}
Platform.Variable.SetValue('@hertzReportingAuthorised', hertzGatewayAuthorised ? '1' : '0');
