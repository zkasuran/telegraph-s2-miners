// Two native Beacon API representations of exactly one requested validator.
// A filtered list is a transport alternative, never another operator vote.
export function beaconSourceMatches(url, stateRoot, index) {
  try {
    const u = new URL(url);
    if (u.hash) return false;
    const base = `/eth/v1/beacon/states/${stateRoot}/validators`;
    if (u.pathname === `${base}/${index}`) return u.search === "";
    const params = [...u.searchParams];
    return u.pathname === base && params.length === 1 &&
      params[0][0] === "id" && params[0][1] === String(index);
  } catch { return false; }
}
export function beaconValidatorRoute(url) {
  const u = new URL(url);
  return u.search === "" && !u.hash &&
    /^\/eth\/v1\/beacon\/states\/(?:0x[0-9a-f]{64}|finalized|head|\d+)\/validators\/\d+$/i.test(u.pathname);
}
function beaconListRoute(url) {
  const u = new URL(url);
  const params = [...u.searchParams];
  return !u.hash && params.length === 1 && params[0][0] === "id" &&
    /^\d+$/.test(params[0][1]) &&
    /^\/eth\/v1\/beacon\/states\/(?:0x[0-9a-f]{64}|finalized|head|\d+)\/validators$/i.test(u.pathname);
}
export function beaconPrimaryUrl(url) {
  // A cold live read took 15.46s before succeeding on this native Nimbus
  // one-id list transport. Try it first, rather than spending 12s on the
  // intermittently unresponsive testing single-record route for every index.
  // Headers and all other operators retain their existing primary route.
  const u = new URL(url);
  return u.origin === "http://testing.mainnet.beacon-api.nimbus.team" && beaconValidatorRoute(url)
    ? beaconRetryUrl(url) : url;
}
export function beaconRetryUrl(url) {
  const u = new URL(url);
  if (u.origin === "http://testing.mainnet.beacon-api.nimbus.team") {
    u.hostname = "unstable.mainnet.beacon-api.nimbus.team";
  } else if (u.origin === "http://unstable.mainnet.beacon-api.nimbus.team") {
    u.hostname = "testing.mainnet.beacon-api.nimbus.team";
  }
  if (beaconValidatorRoute(url)) {
    const index = u.pathname.slice(u.pathname.lastIndexOf("/") + 1);
    u.pathname = u.pathname.slice(0, u.pathname.lastIndexOf("/"));
    u.search = `?id=${index}`;
  } else if (beaconListRoute(url)) {
    const index = u.searchParams.get("id");
    u.pathname += `/${index}`;
    u.search = "";
  }
  return u.href;
}
