// Only emit escaped data inside the inert JSON block, including for script-like names.
payload.gatewayAuthorised = hertzGatewayAuthorised;
var json = Platform.Function.Stringify(payload);
json = json
  .split(String.fromCharCode(60)).join('\\u003c')
  .split(String.fromCharCode(62)).join('\\u003e')
  .split(String.fromCharCode(38)).join('\\u0026')
  .split(String.fromCharCode(8232)).join('\\u2028')
  .split(String.fromCharCode(8233)).join('\\u2029');
Platform.Variable.SetValue('@hertzReportJSON', json);
