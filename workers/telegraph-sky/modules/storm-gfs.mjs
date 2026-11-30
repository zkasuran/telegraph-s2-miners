// Source-native GFS decoding. No model inference, invented bounds or cumulative summing.
export const GFS_RAIN = 'Total_precipitation_surface_Mixed_intervals_Accumulation';
export const GFS_GUST = 'Wind_speed_gust_surface';
const BASE = 'https://thredds.ucar.edu/thredds/ncss/grid/grib/NCEP/GFS/Global_0p25deg/Best';
const HOUR = 3600000;
const finite = Number.isFinite;
const r1 = n => Math.round(n * 10) / 10;
const iso = n => new Date(n).toISOString();
function require(ok, message) { if (!ok) throw new Error(`GFS: ${message}`); }

export function gfsNativeUrl(g, now, hours) {
  // Bounding a single explicit nearest quarter-degree cell obtains CF time bounds;
  // the point/CSV delivery discards them. Neither is a pinpoint forecast.
  const lat = Math.round(g.lat * 4) / 4, lon = Math.round(g.lon * 4) / 4;
  const start = Math.floor(now / (6 * HOUR)) * 6 * HOUR - 6 * HOUR;
  const horizon = Math.ceil(hours / 24) * 24 + 12;
  const url = new URL(BASE);
  for (const v of [GFS_GUST, GFS_RAIN]) url.searchParams.append('var', v);
  for (const [k, v] of Object.entries({ north:Math.min(90,lat+.001), south:Math.max(-90,lat-.001),
    east:lon+.001, west:lon-.001, time_start:iso(start), time_end:iso(start+horizon*HOUR), accept:'netcdf3' })) url.searchParams.set(k,v);
  return url.href;
}

// Bounded CDF1 reader; support fixed and record variables, reject other formats.
export function readCdf(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  require(b.length >= 32 && b.length <= 2 * 1024 * 1024, 'invalid body size');
  require(b[0]===67 && b[1]===68 && b[2]===70 && b[3]===1, 'unsupported netCDF format');
  const view = new DataView(b.buffer,b.byteOffset,b.byteLength), decoder = new TextDecoder('utf-8',{fatal:true});
  let pos = 4;
  const widths = {1:1,2:1,3:2,4:4,5:4,6:8};
  function within(p,n) { require(Number.isInteger(p) && Number.isInteger(n) && p>=0 && n>=0 && p+n<=b.length,'truncated CDF'); }
  function uint() { within(pos,4);const v=view.getUint32(pos);pos+=4;return v; }
  function name() { const n=uint();require(n>0 && n<=1024,'invalid CDF name');within(pos,n);const v=decoder.decode(b.subarray(pos,pos+n));pos+=Math.ceil(n/4)*4;return v; }
  function value(type,p) {
    within(p,widths[type]);
    return ({1:()=>view.getInt8(p),2:()=>String.fromCharCode(view.getUint8(p)),3:()=>view.getInt16(p),
      4:()=>view.getInt32(p),5:()=>view.getFloat32(p),6:()=>view.getFloat64(p)})[type]();
  }
  function list(tag) { const t=uint(),n=uint();require((t===tag || t===0 && n===0) && n<=256,'unsupported CDF list');return n; }
  function attrs() {
    const a={};for(let i=0,n=list(12);i<n;i++) {
      const k=name(),t=uint(),count=uint();require(widths[t] && count<=65536 && !Object.hasOwn(a,k),'invalid CDF attribute');
      within(pos,count*widths[t]);const vals=Array.from({length:count},(_,j)=>value(t,pos+j*widths[t]));
      a[k]=t===2 ? vals.join('').replace(/\0+$/,'') : vals;pos+=Math.ceil(count*widths[t]/4)*4;
    }return a;
  }
  const records=uint();require(records<=4096,'unbounded CDF records');
  const dims=[];for(let i=0,n=list(10);i<n;i++) { const k=name(),size=uint();require(size<=65536 && !dims.some(d=>d.name===k),'invalid CDF dimension');dims.push({name:k,size}); }
  require(dims.filter(d=>d.size===0).length<=1,'multiple record dimensions');
  const global=attrs(), vars={};
  for(let i=0,n=list(11);i<n;i++) {
    const k=name(),rank=uint();require(rank<=8 && !Object.hasOwn(vars,k),'invalid CDF variable');
    const ids=Array.from({length:rank},()=>uint());require(ids.every(id=>id<dims.length),'invalid dimension index');
    const attributes=attrs(),type=uint(),size=uint(),begin=uint();require(widths[type],'unsupported CDF type');
    const shape=ids.map(id=>dims[id].size || records), count=shape.reduce((a,v)=>a*v,1);
    require(count<=262144 && ids.slice(1).every(id=>dims[id].size!==0),'invalid variable size');
    vars[k]={attributes,type,size,begin,shape,dimensions:ids.map(id=>dims[id].name),record:ids.length>0 && dims[ids[0]].size===0,count};
  }
  const headerEnd=pos, stride=Object.values(vars).filter(v=>v.record).reduce((s,v)=>s+v.size,0);
  for(const v of Object.values(vars)) {
    const inner=v.record ? v.shape.slice(1).reduce((s,n)=>s*n,1) : v.count;
    require(v.begin>=headerEnd && v.size>=inner*widths[v.type],'invalid CDF data offset/size');
    v.values=Array.from({length:v.count},(_,i)=>value(v.type,v.begin+(v.record ? Math.floor(i/inner)*stride+(i%inner)*widths[v.type] : i*widths[v.type])));
  }
  return {global,variables:vars};
}

function clock(v) {
  require(v && /^Hour since \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(v.attributes.units), 'unknown time units');
  require(!v.attributes.calendar || v.attributes.calendar==='proleptic_gregorian','unknown calendar');
  const base=Date.parse(v.attributes.units.slice(11));require(finite(base),'invalid time origin');
  return v.values.map(x=>{require(finite(x),'missing clock');return base+x*HOUR;});
}
function validValue(v,x) {
  return finite(x) && !['_FillValue','missing_value'].some(k=>(v.attributes[k] || []).includes(x));
}
function axes(vars,field) {
  const v=vars[field];require(v && v.shape.length===3 && v.shape[1]===1 && v.shape[2]===1,'not one grid cell');
  require(v.dimensions[1]==='latitude' && v.dimensions[2]==='longitude','unknown spatial axes');
  const coords=String(v.attributes.coordinates || '').trim().split(/\s+/);
  const t=vars[v.dimensions[0]];require(t && t.attributes.standard_name==='time' && t.shape.length===1 && t.values.length===v.values.length,'unknown time axis');
  const refs=coords.filter(k=>vars[k]?.attributes.standard_name==='forecast_reference_time');require(refs.length===1,'missing/ambiguous issue clock');
  const ref=vars[refs[0]];require(ref.shape.length===1 && ref.values.length===v.values.length,'invalid reference time axis');
  return {v,t,times:clock(t),refs:clock(ref)};
}

export function gfsNative(bytes,g,now,to,url) {
  const {variables:vars}=readCdf(bytes);
  require(vars.latitude?.attributes.units==='degrees_north' && vars.longitude?.attributes.units==='degrees_east','unknown grid units');
  require(vars.latitude.values.length===1 && vars.longitude.values.length===1,'multiple grid cells');
  const lat=vars.latitude.values[0],lon=vars.longitude.values[0];
  require(finite(lat) && finite(lon) && Math.abs(lat-g.lat)<=.126 && Math.abs(((lon-g.lon+540)%360)-180)<=.126,'grid identity mismatch');
  const gustAxes=axes(vars,GFS_GUST);require(gustAxes.v.attributes.units==='m/s','unknown gust units');
  const samples=[];
  for(let i=0;i<gustAxes.times.length;i++) {
    const at=gustAxes.times[i],ref=gustAxes.refs[i],x=gustAxes.v.values[i];
    require((i===0 || at>gustAxes.times[i-1]) && ref<=at && ref<=now+HOUR && ref>=now-36*HOUR,'stale or invalid gust timeline');
    if(at>=now && at<=to && validValue(gustAxes.v,x) && x>=0 && x*3.6<=500) samples.push({at,value:r1(x*3.6),reference_time:iso(ref)});
  }
  const peak=samples.reduce((best,row)=>!best || row.value>best.value ? row : best,null);
  const gust={value:peak?.value ?? null,source_url:url,sample_valid_at:peak ? iso(peak.at) : null,source_period:null,
    coverage_hours:0,complete:false,sample_count:samples.length,grid_latitude:lat,grid_longitude:lon,
    sampling_hours:gustAxes.times.slice(1).reduce((m,t,i)=>Math.max(m,(t-gustAxes.times[i])/HOUR),0),
    series_start:iso(gustAxes.times[0]),series_end:iso(gustAxes.times.at(-1)),
    forecast_reference_times:[...new Set(samples.map(s=>s.reference_time))],
    method:'Maximum of source timestamped gust forecasts inside the requested window. Nearest-grid samples are not continuous interval coverage or guaranteed intervening peaks; zero interval coverage does not mean no samples.'};
  const rainAxes=axes(vars,GFS_RAIN);require(rainAxes.v.attributes.units==='kg.m-2','unknown precipitation units');
  const bounds=vars[rainAxes.t.attributes.bounds];require(bounds && bounds.shape.length===2 && bounds.shape[0]===rainAxes.times.length && bounds.shape[1]===2 && bounds.attributes.units===rainAxes.t.attributes.units,'missing actual rainfall bounds');
  const times=clock(bounds),periods=[];let excluded=0,missing=0;
  for(let i=0;i<rainAxes.times.length;i++) {
    const start=times[2*i],end=times[2*i+1],ref=rainAxes.refs[i],amount=rainAxes.v.values[i];
    require(end>start && rainAxes.times[i]>=start && rainAxes.times[i]<=end && ref<=start && ref<=now+HOUR && ref>=now-36*HOUR,'stale or invalid accumulation clock');
    if(end-start!==6*HOUR) { excluded++;continue; }
    if(!validValue(rainAxes.v,amount) || amount<0 || amount>5000) { missing++;continue; }
    periods.push({start,end,precip:amount,forecast_reference_time:iso(ref)});
  }
  periods.sort((a,b)=>a.start-b.start);
  require(periods.length>0 && periods.every((p,i)=>i===0 || p.start>=periods[i-1].end),'overlapping/duplicate six-hour accumulations');
  return {gust,precipitation_periods:periods,grid_latitude:lat,grid_longitude:lon,
    excluded_nested_or_other_duration_intervals:excluded,missing_six_hour_intervals:missing,
    rainfall_method:'Only actual source-native non-overlapping six-hour accumulation bounds are used. Nested cumulative intervals are excluded, never added or differenced. kg/m² liquid-water precipitation converts to mm. Window boundary fractions are time-proportional forecast estimates, not observed hourly rainfall.',
    forecast_reference_times:[...new Set(periods.filter(p=>p.end>now && p.start<to).map(p=>p.forecast_reference_time))]};
}
