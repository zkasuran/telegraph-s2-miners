// Parse explicit geographic notation; never infer coordinates from pollution
// readings or substitute a city. Retain all original temporal/scale qualifiers.
const number='[+-]?\\d+(?:\\.\\d+)?';
function axis(raw,hemisphere,limit) {
  let value=Number(raw);
  if(!Number.isFinite(value)||Math.abs(value)>limit) throw new Error('Coordinates are out of range.');
  if(hemisphere) {
    const sign=/[SW]/i.test(hemisphere)?-1:1;
    if((raw.startsWith('-')&&sign===1)||(raw.startsWith('+')&&sign===-1)) throw new Error('Coordinate sign conflicts with its hemisphere.');
    value=Math.abs(value)*sign;
  }
  return value;
}
function dmsCoordinates(text) {
  // Explicit degree/minute/second symbols and hemispheres are mandatory. Bare
  // numbers, incomplete DMS and mixed decimal/DMS pairs never become coordinates.
  const token=/(?<![\w.+-])(?:(latitude|lat|longitude|lon|lng)\s*[:=]?\s*)?([+-]?\d+)\s*°\s*(\d+)\s*[′']\s*(\d+(?:\.\d+)?)\s*[″"]\s*([NSEW])\b/gi;
  const matches=[...text.matchAll(token)];
  if(!matches.length)return null;
  const ns=matches.filter(m=>/[NS]/i.test(m[5])),ew=matches.filter(m=>/[EW]/i.test(m[5]));
  if(ns.length!==1||ew.length!==1||matches.length!==2)throw new Error('Supply exactly one complete DMS latitude and one complete DMS longitude.');
  function convert(m,limit) {
    const label=m[1]?.toLowerCase(),hemisphere=m[5],minutes=Number(m[3]),seconds=Number(m[4]);
    if(label && (/^(lat|latitude)$/.test(label)!==/[NS]/i.test(hemisphere)))throw new Error('Coordinate axis label conflicts with its hemisphere.');
    axis(m[2],hemisphere,limit); // Preserve explicit sign/hemisphere conflict checks.
    if(minutes>=60||seconds>=60||!Number.isFinite(seconds))throw new Error('DMS minutes and seconds must each be less than 60.');
    const magnitude=Math.abs(Number(m[2]))+minutes/60+seconds/3600;
    if(magnitude>limit)throw new Error('Coordinates are out of range.');
    return magnitude*(/[SW]/i.test(hemisphere)?-1:1);
  }
  let remainder=text;
  for(const m of [...matches].reverse())remainder=remainder.slice(0,m.index)+' '+remainder.slice(m.index+m[0].length);
  // Other explicit coordinate fragments must not be silently discarded. Valid
  // ancillary readings such as PM2.5 are not coordinates and remain untouched.
  if(/[°′″]|\d\s*['"]/.test(remainder)||explicitCoordinates(remainder))throw new Error('Mixed, incomplete or conflicting coordinate descriptions.');
  return {lat:convert(ns[0],90),lon:convert(ew[0],180)};
}
export function explicitCoordinates(text,plain=false) {
  if(!text)return null;
  const dms=dmsCoordinates(text);
  if(dms)return dms;
  if(/\d\s*°\s*\d|\d\s*[′'″"]\s*[NSEW]\b/i.test(text)&&/\b(?:latitude|longitude|lat|lon|lng|[NSEW])\b/i.test(text))throw new Error('Supply complete degrees/minutes/seconds with hemisphere, or decimal-degree coordinates.');
  const lat=[...text.matchAll(new RegExp('\\b(?:latitude|lat)\\s*[:=]?\\s*('+number+')(?:\\s*°)?(?:\\s*([NS])\\b)?','gi'))];
  const lon=[...text.matchAll(new RegExp('\\b(?:longitude|lon|lng)\\s*[:=]?\\s*('+number+')(?:\\s*°)?(?:\\s*([EW])\\b)?','gi'))];
  if(lat.length||lon.length) {
    if(lat.length!==1||lon.length!==1)throw new Error('Supply exactly one latitude and one longitude.');
    // Do not partially interpret incomplete DMS notation as decimal degrees.
    for(const match of [...lat,...lon]) if(/^\s*\d|^[′'″"]/.test(text.slice(match.index+match[0].length)))throw new Error('Supply complete degrees/minutes/seconds with hemisphere, or decimal-degree coordinates.');
    return {lat:axis(lat[0][1],lat[0][2],90),lon:axis(lon[0][1],lon[0][2],180)};
  }
  const ns=[...text.matchAll(new RegExp('(?<![\\w.])('+number+')\\s*°?\\s*([NS])\\b','gi'))];
  const ew=[...text.matchAll(new RegExp('(?<![\\w.])('+number+')\\s*°?\\s*([EW])\\b','gi'))];
  if(ns.length||ew.length) {
    if(ns.length!==1||ew.length!==1)throw new Error('Supply exactly one north/south latitude and one east/west longitude.');
    // Minutes preceding a direction must not be mistaken for the degree value.
    for(const m of [...ns,...ew])if(/[°′'″"]\s*$/.test(text.slice(0,m.index)))throw new Error('Supply complete degrees/minutes/seconds with hemisphere, or decimal-degree coordinates.');
    return {lat:axis(ns[0][1],ns[0][2],90),lon:axis(ew[0][1],ew[0][2],180)};
  }
  if(plain) {
    const pair=text.match(new RegExp('^\\s*\\(?\\s*('+number+')\\s*[,;]\\s*('+number+')\\s*\\)?\\s*$'));
    if(pair)return {lat:axis(pair[1],null,90),lon:axis(pair[2],null,180)};
  }
  return null;
}
export function coordinateRequest(original) {
  const url=new URL(original.url),q=url.searchParams;
  const descriptions=['question','query','q','city','location','place'].filter(k=>q.get(k)).map(k=>({key:k,text:q.get(k)}));
  const coordinates=descriptions.map(d=>({...d,point:explicitCoordinates(d.text,['city','location','place'].includes(d.key))})).filter(d=>d.point);
  if(!coordinates.length)return original;
  const first=coordinates[0].point;
  if(coordinates.some(d=>d.point.lat!==first.lat||d.point.lon!==first.lon))throw new Error('Conflicting coordinate descriptions.');
  const lat=q.get('lat')??q.get('latitude'),lon=q.get('lon')??q.get('longitude');
  if(lat!==null||lon!==null) {
    if(lat===null||lon===null||!lat.trim()||!lon.trim()||Number(lat)!==first.lat||Number(lon)!==first.lon)throw new Error('Coordinate text conflicts with explicit lat/lon parameters.');
  }
  // A separate city is a constraint, not a disposable hint. Let the caller
  // resolve the ambiguity instead of silently ignoring one requested location.
  if(descriptions.some(d=>['city','location','place'].includes(d.key)&&!coordinates.some(c=>c.key===d.key)))throw new Error('Supply a coordinate request without a separate city constraint.');
  q.set('lat',String(first.lat));q.set('lon',String(first.lon));
  for(const d of coordinates)if(['city','location','place'].includes(d.key)) {
    if(!q.get('question')&&!q.get('query')&&!q.get('q'))q.set('question',d.text);
    q.delete(d.key);
  }
  return new Request(url,original);
}
