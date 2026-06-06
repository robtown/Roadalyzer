/**
 * API base URLs. Uses same-origin paths on localhost (see server.js).
 * npm start → live Iowa RAMS via connector/ (default)
 * npm run start:mock → mocks/ only
 * Set ROADALYZER_FORCE_LEGACY_API = true in the console to hit the dead EC2 host.
 */
(function (global) {
  var legacy = 'http://ec2-23-20-37-199.compute-1.amazonaws.com';
  var loc = global.location;
  var protocol = loc && loc.protocol;
  // Same-origin API when served over http(s) (npm start, IIS, etc.)
  var useLocal =
    !global.ROADALYZER_FORCE_LEGACY_API &&
    (protocol === 'http:' || protocol === 'https:');
  var origin = useLocal ? '' : legacy;

  global.ROADALYZER_API = {
    routes: useLocal
      ? origin + '/IowaMavricService_2.1/Service/Routes'
      : 'js/RouteList.json',
    xingFeatures: origin + '/IowaMavricService_2.1/Service/XingFeatures/',
    elementInfo: origin + '/IowaMavricService_2.1/Service/ElementInfo/',
    minMaxValues: origin + '/IowaMavricService/IowaMavricService.svc/MinMaxValues/',
    latLong: origin + '/IowaMavricService/IowaMavricService.svc/LatLong/',
  };
})(window);
