// Original dimensional extension. Semantics: Kubernetes resource metrics docs,
// resource.Quantity grammar, and NIST SI/binary prefixes. No telemetry is embedded.
import {roundedRatio} from './meter-numbers.mjs';
const INTENT = 'CLOUD_RESOURCE_USAGE_GENERAL';
const QUESTIONS = ['question','query','q','text','input','content'];
const DATA = ['metrics','data','readings'];
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const stable = x => object(x) ? JSON.stringify(Object.fromEntries(Object.keys(x).sort().map(k => [k,JSON.parse(stable(x[k]))]))) : JSON.stringify(x);
const missing = reason => ({intent:INTENT,ok:false,verdict:'Insufficient information',error:'invalid_or_unavailable_reading',
  summary:`Insufficient information. ${reason}`,source:'No verified usage value available',model_used:false,as_of:new Date().toISOString()});

const CPU = {core:[1n,1n],cores:[1n,1n],vCPU:[1n,1n],vCPUs:[1n,1n],
  millicore:[1n,1000n],millicores:[1n,1000n],millicpu:[1n,1000n],milliCPU:[1n,1000n],mCPU:[1n,1000n],
  microcores:[1n,1000000n],uCPU:[1n,1000000n],nanocores:[1n,1000000000n],nCPU:[1n,1000000000n]};
const MEMORY = {B:[1n,1n],KB:[1000n,1n],MB:[1000000n,1n],GB:[1000000000n,1n],TB:[1000000000000n,1n],
  KiB:[1024n,1n],MiB:[1024n**2n,1n],GiB:[1024n**3n,1n],TiB:[1024n**4n,1n]};
const DECIMAL = {'':[1n,1n],n:[1n,1000000000n],u:[1n,1000000n],m:[1n,1000n],
  k:[1000n,1n],M:[1000000n,1n],G:[1000000000n,1n],T:[1000000000000n,1n],P:[1000000000000000n,1n],E:[1000000000000000000n,1n]};
const BINARY = Object.fromEntries(['Ki','Mi','Gi','Ti','Pi','Ei'].map((s,i)=>[s,[1024n**BigInt(i+1),1n]]));
const NEW = new Set([...Object.keys(CPU).filter(u=>!['core','cores','vCPU','vCPUs'].includes(u)),...Object.keys(DECIMAL).filter(Boolean),...Object.keys(BINARY),'ki','mi']);
// Reference: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
const RESOURCE_GUIDE = 'Kubernetes documentation, Resource Management for Pods and Containers';
const CONVERT_QUANTITY = /^convert\s+(?:(\S+)\s+(?:of\s+)?kubernetes\s+(cpu|memory)|kubernetes\s+(cpu|memory)\s+(\S+))\s+(?:to|into)\s+([a-z]+)[.?!]?$/i;

function standaloneConversion(question, reading) {
  if (reading) return null;
  const match = CONVERT_QUANTITY.exec(question);
  if (!match) return null;
  const raw = match[1] ?? match[4];
  const kind = (match[2] ?? match[3]).toLowerCase();
  const target = match[5];
  const unit = /^(?:cores?|vcpus?)$/i.test(target) ? 'cores' : /^bytes?$/i.test(target) ? 'B' : target;
  if (!(kind === 'cpu' ? unit === 'cores' : Object.hasOwn(MEMORY,unit))) return null;
  const output = factor(unit,kind).ratio;
  const baseValue = quantity(raw,kind);
  const value = baseValue / Number(output[0]);
  return {intent:INTENT,ok:true,operation:'convert',resource:`Kubernetes ${kind === 'cpu' ? 'CPU' : 'memory'}`,
    original_quantity:raw,value,unit,source:RESOURCE_GUIDE,
    summary:`${raw} of Kubernetes ${kind === 'cpu' ? 'CPU' : 'memory'} is ${value} ${unit}. This converts the supplied quantity, not a live usage measurement. Source: ${RESOURCE_GUIDE}`,
    verification:'request_supplied_conversion',model_used:false,as_of:new Date().toISOString()};
}

function dimension(resource) {
  if (resource === undefined) return null;
  if (typeof resource !== 'string' || !resource.trim()) throw new Error('resource must name one resource.');
  const cpu = /\b(?:cpu|cores?|vcpus?)\b/i.test(resource), memory = /\bmemory\b/i.test(resource);
  if (cpu && memory) throw new Error('Select one CPU or memory resource.');
  return cpu ? 'cpu' : memory ? 'memory' : null;
}

function factor(unit,kind) {
  if (Object.hasOwn(CPU,unit)) {
    if (kind === 'memory') throw new Error('CPU units cannot describe memory.');
    return {kind:'cpu',ratio:CPU[unit]};
  }
  if (Object.hasOwn(MEMORY,unit) || Object.hasOwn(BINARY,unit)) {
    if (kind === 'cpu') throw new Error('Byte units cannot describe CPU.');
    return {kind:'memory',ratio:MEMORY[unit] || BINARY[unit]};
  }
  if (Object.hasOwn(DECIMAL,unit)) {
    if (!kind) throw new Error('Kubernetes quantity suffixes need an explicit CPU or memory resource; m alone is ambiguous.');
    return {kind,ratio:DECIMAL[unit]};
  }
  throw new Error(`Unsupported case-sensitive quantity unit ${unit}.`);
}

function decimal(raw) {
  if (typeof raw !== 'string' || raw.length>100) throw new Error('Quantity must be a bounded decimal.');
  const m=raw.match(/^\+?(\d+(?:\.\d*)?|\.\d+)(?:[eE]([+-]?\d+))?$/);
  if (!m) throw new Error('Quantity must be finite, non-negative and explicit.');
  const exponent=Number(m[2]||0), places=(m[1].split('.')[1]||'').length;
  if (Math.abs(exponent)>30) throw new Error('Quantity exponent exceeds supported numeric precision.');
  const shift=exponent-places,n=BigInt(m[1].replace('.',''));
  return shift>=0 ? [n*10n**BigInt(shift),1n] : [n,10n**BigInt(-shift)];
}

function convert(raw,ratio) {
  const [n,d]=decimal(raw), numerator=n*ratio[0],denominator=d*ratio[1];
  if (numerator>BigInt(Number.MAX_SAFE_INTEGER)*denominator) throw new Error('Converted quantity exceeds supported numeric precision.');
  const result=Number(numerator)/Number(denominator);
  if (!Number.isFinite(result) || (numerator>0n && result===0)) throw new Error('Converted quantity is outside supported numeric precision.');
  return result;
}

export function quantity(raw,kind) {
  if (typeof raw !== 'string') throw new Error('A native Kubernetes resource quantity must retain its original string.');
  const m=raw.match(/^(\+?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)([a-zA-Z]*)$/);
  if (!m) throw new Error('Invalid Kubernetes resource quantity.');
  if (!Object.hasOwn(DECIMAL,m[2]) && !Object.hasOwn(BINARY,m[2])) throw new Error('Invalid case-sensitive Kubernetes quantity suffix.');
  return convert(m[1],factor(m[2],kind).ratio);
}

function envelope(q) {
  let question='',reading;
  const setQuestion = value => {
    if (typeof value!=='string') throw new Error('The question must be a string.');
    value=value.trim();
    if (question && value && question!==value) throw new Error('Conflicting question aliases were supplied.');
    question ||= value;
  };
  const setReading = value => {
    if (!object(value)) throw new Error('Supply one measurement object.');
    if (reading && stable(reading)!==stable(value)) throw new Error('Conflicting measurement objects were supplied.');
    reading ||= value;
  };
  for (const key of [...QUESTIONS,...DATA]) {
    if (new Set(q.getAll(key).map(x=>x.trim())).size>1) throw new Error(`Conflicting repeated ${key} parameters.`);
    const text=q.get(key)?.trim();
    if (!text) continue;
    if (!/^[{[]/.test(text)) {
      if (!QUESTIONS.includes(key)) throw new Error('Measurements must be JSON objects.');
      setQuestion(text);continue;
    }
    const parsed=JSON.parse(text);
    if (!object(parsed) || (parsed.params!==undefined && !object(parsed.params))) throw new Error('A JSON envelope must be an object.');
    const payload=parsed.params ?? parsed;
    for (const k of QUESTIONS) if (payload[k]!==undefined) setQuestion(payload[k]);
    const containers=DATA.filter(k=>payload[k]!==undefined);
    if (containers.length) {
      if (Object.keys(payload).some(k=>![...QUESTIONS,...DATA,'intent'].includes(k))) throw new Error('Do not mix envelope and measurement fields.');
      for (const k of containers)setReading(payload[k]);
    } else {
      const fields=Object.fromEntries(Object.entries(payload).filter(([k])=>!QUESTIONS.includes(k)&&k!=='intent'));
      if (Object.keys(fields).length)setReading(fields);
    }
  }
  return {question,reading};
}

function native(reading,question) {
  const snapshot=reading.snapshot ?? reading;
  if (!['NodeMetrics','PodMetrics'].includes(snapshot.kind) || !/^metrics\.k8s\.io\/v1(?:beta1)?$/.test(snapshot.apiVersion||'')) throw new Error('Supply one NodeMetrics or PodMetrics snapshot with its API version; lists require explicit selection before sending.');
  if (reading.snapshot && Object.keys(reading).some(k=>!['snapshot','resource','container','source_url','unit'].includes(k))) throw new Error('Do not override a native snapshot with scalar measurements.');
  const requested=[...new Set([...question.matchAll(/\b(cpu|memory)\b/gi)].map(m=>m[1].toLowerCase()))];
  const kind=reading.resource ?? (requested.length===1 ? requested[0] : null);
  if (!['cpu','memory'].includes(kind) || requested.some(k=>k!==kind)) throw new Error('Select exactly one matching CPU or memory resource.');
  if (/\b(?:utili[sz]ation|percent|percentage|remaining|capacity|limits?|requests?|total|sum|rss|resident|peak|maximum|instant|instantaneous|current|live|now|per second|since|yesterday|last|over|seconds|cpu-seconds)\b|%/i.test(question)) throw new Error('This snapshot supplies average CPU cores or memory working-set bytes, not a percentage, limit, RSS, peak, different time interval or current live reading.');
  const rounding=question.match(/,?\s+rounded to (\d+) decimal places?[?.]?$/i);
  let places=null;
  if (/\brounded to\b/i.test(question)) {
    if (!rounding || (question.match(/\brounded to\b/gi)||[]).length!==1) throw new Error('Request one rounding precision as rounded to N decimal places.');
    places=Number(rounding[1]);
    if (places>12) throw new Error('Request 0 to 12 decimal places.');
  }
  const askUnits=[...question.matchAll(/\bin\s+([\w%]+)\b/g)].map(m=>m[1]).filter(u=>!['the','a','an','supplied','published'].includes(u));
  if (/\bin\s+[\w%]+\s+(?:or|and)\s+[\w%]+\b/i.test(question)) throw new Error('Request one output unit, not alternatives.');
  if (new Set(askUnits).size>1 || reading.unit!==undefined&&askUnits.some(u=>u!==reading.unit)) throw new Error('Conflicting requested output units.');
  const unit=reading.unit ?? askUnits[0] ?? (kind==='cpu'?'cores':'B');
  const output=factor(unit,kind);
  if (!/\b(?:used|usage|report|show)\b/i.test(question)) throw new Error('Request the supplied CPU or memory usage explicitly.');
  if (typeof snapshot.metadata?.name!=='string' || !snapshot.metadata.name.trim()) throw new Error('Native metrics need their resource identity.');
  const timestamp=snapshot.timestamp;
  if (typeof timestamp!=='string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(timestamp) || !Number.isFinite(Date.parse(timestamp))) throw new Error('Native metrics need an explicit valid observation timestamp.');
  const duration=typeof snapshot.window==='string' && snapshot.window.match(/^(\d+(?:\.\d+)?)(ms|s|m|h)$/);
  const windowSeconds=duration ? Number(duration[1])*({ms:.001,s:1,m:60,h:3600}[duration[2]]) : 0;
  if (!(windowSeconds>0) || !Number.isFinite(windowSeconds)) throw new Error('Native metrics need a positive bounded measurement window.');
  const start=Date.parse(timestamp)-windowSeconds*1000;
  if (!Number.isFinite(start) || Math.abs(start)>8.64e15) throw new Error('Measurement interval is outside supported timestamps.');
  let usage=snapshot.usage,container;
  if (snapshot.kind==='PodMetrics') {
    if (!Array.isArray(snapshot.containers) || !snapshot.containers.length || snapshot.containers.length>64) throw new Error('PodMetrics needs a bounded non-empty container list.');
    const names=snapshot.containers.map(c=>c.name);
    if (names.some(n=>typeof n!=='string'||!n) || new Set(names).size!==names.length) throw new Error('Container identities must be distinct.');
    container=reading.container ?? (names.length===1 ? names[0] : null);
    if (typeof container!=='string' || !names.includes(container)) throw new Error('Select exactly one supplied container; no container aggregation is assumed.');
    usage=snapshot.containers.find(c=>c.name===container).usage;
  } else if (reading.container!==undefined) throw new Error('A NodeMetrics reading has no container selector.');
  if (!object(usage) || usage[kind]===undefined) throw new Error('The selected resource quantity is missing.');
  const baseValue=quantity(usage[kind],kind);
  let value=baseValue*Number(output.ratio[1])/Number(output.ratio[0]), roundedDecimal, exactRatio;
  if (places!==null) {
    // Derive the display from the original publisher decimal, never an already
    // converted floating-point value. This is presentation, not billing roundup.
    const match=usage[kind].match(/^(\+?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)([a-zA-Z]*)$/);
    const [n,d]=decimal(match[1]), from=factor(match[2],kind).ratio;
    const numerator=n*from[0]*output.ratio[1], denominator=d*from[1]*output.ratio[0];
    if (numerator>BigInt(Number.MAX_SAFE_INTEGER)*denominator) throw new Error('Output conversion exceeds supported numeric precision.');
    value=Number(numerator)/Number(denominator);
    roundedDecimal=roundedRatio(numerator,denominator,places);
    exactRatio={numerator:numerator.toString(),denominator:denominator.toString()};
  }
  if (!Number.isFinite(value)||value>Number.MAX_SAFE_INTEGER) throw new Error('Output conversion exceeds supported numeric precision.');
  const metric=kind==='cpu'?'average CPU core usage':'memory working set';
  return {intent:INTENT,ok:true,value,unit,resource:`${snapshot.kind} ${snapshot.metadata.namespace?snapshot.metadata.namespace+'/':''}${snapshot.metadata.name}${container?'/'+container:''} ${kind}`,
    operation:'used',metric,original_quantity:usage[kind],observed_at:timestamp,window:snapshot.window,
    ...(kind==='cpu'?{measurement_interval:{start:new Date(start).toISOString(),end:timestamp}}:{}),
    ...(places===null?{}:{rounded_decimal:roundedDecimal,decimal_places:places,exact_ratio:exactRatio,
      rounding:'decimal half-up; presentation only, source readings unchanged'}),
    summary:`${value} ${unit}${places===null?'':` (${roundedDecimal} ${unit})`}. ${metric} from supplied ${snapshot.kind} ${snapshot.metadata.name}${container?'/'+container:''}: ${usage[kind]}, observed ${timestamp}${kind==='cpu'?` over ${snapshot.window}`:''}; request-supplied snapshot, not independently verified live telemetry.`,
    source:'Request-supplied Kubernetes Metrics API snapshot',verification:'request_supplied_unverified',
    ...(reading.source_url?{request_source_url:String(reading.source_url).slice(0,1000)}:{}),model_used:false,as_of:new Date().toISOString()};
}

function scalar(reading) {
  const kind=dimension(reading.resource), target=factor(reading.unit,kind);
  const unit=target.kind==='cpu'?'cores':'B';
  const normalized={...reading,unit};
  for (const key of ['used','consumed','usage','spend','cost','capacity','limit','budget','remaining','available','value']) {
    if (reading[key]===undefined)continue;
    const v=reading[key], sourceUnit=reading[key+'_unit'] || reading[key==='capacity'||key==='limit'||key==='budget'?'capacity_unit':key==='remaining'||key==='available'?'remaining_unit':'used_unit'];
    if (object(v) && sourceUnit && v.unit && v.unit!==sourceUnit) throw new Error('Conflicting quantity unit declarations.');
    const raw=object(v)?v.value:v, originalUnit=(object(v)&&v.unit)||sourceUnit||reading.unit;
    if (typeof raw!=='number'||!Number.isFinite(raw)||raw<0||raw>Number.MAX_SAFE_INTEGER) throw new Error('Scalar quantities need finite non-negative JSON numbers.');
    const from=factor(originalUnit,target.kind);
    normalized[key]=convert(String(raw),from.ratio);
  }
  if (reading.values!==undefined) {
    if (!Array.isArray(reading.values)||!reading.values.length||reading.values.length>1000) throw new Error('Supply a bounded values array.');
    normalized.values=reading.values.map(v=>{
      if (typeof v!=='number'||!Number.isFinite(v)||v<0) throw new Error('Aggregation values must be non-negative JSON numbers.');
      return convert(String(v),target.ratio);
    });
  }
  for (const k of Object.keys(normalized))if(k.endsWith('_unit'))delete normalized[k];
  return normalized;
}

function relevant(x) {
  if (!object(x))return false;
  return ['NodeMetrics','PodMetrics','NodeMetricsList','PodMetricsList'].includes(x.kind) || x.snapshot!==undefined ||
    Object.entries(x).some(([k,v])=>(k==='unit'||k.endsWith('_unit'))&&NEW.has(v)||object(v)&&relevant(v));
}

export async function kubernetesUsage(q,delegate) {
  const tokens=/\b(?:millicores?|millicpu|milliCPU|mCPU|microcores|uCPU|nanocores|nCPU)\b/;
  const values=[...q.values()];
  const legacyMatch=values.some(v=>tokens.test(v)||/"(?:snapshot|kind)"\s*:/.test(v)||/"(?:unit|\w+_unit)"\s*:\s*"(?:[KMGTPE]i?|[kmnu]|ki|mi)"/.test(v));
  const conversionMatch=values.some(v=>v.length<=8000 && CONVERT_QUANTITY.test(v.trim()));
  if (!legacyMatch && !conversionMatch)return null;
  if (values.some(v=>v.length>8000))return missing('An input exceeds the registered 8,000-character limit.');
  try {
    const {question,reading}=envelope(q);
    const converted=standaloneConversion(question,reading);
    if (converted)return converted;
    if (!legacyMatch)return null;
    if (reading && (reading.snapshot!==undefined || /Metrics(?:List)?$/.test(reading.kind||'')))return native(reading,question);
    if (reading && relevant(reading)) {
      if (reading.resources!==undefined) {
        // Let the existing selector enforce consistency; normalize only its readings.
        const resources=Object.fromEntries(Object.entries(reading.resources).map(([name,row])=>[name,relevant(row)?scalar({...row,resource:row.resource??name}):row]));
        return delegate(new URLSearchParams({question,metrics:JSON.stringify({...reading,resources})}));
      }
      const normalized=scalar(reading);
      const answer=await delegate(new URLSearchParams({question,metrics:JSON.stringify(normalized)}));
      if (answer.ok)answer.quantity_normalization={original:reading,normalized_unit:normalized.unit};
      return answer;
    }
    if (reading)return null;
    if (dimension(question)==='memory') throw new Error('CPU quantity units cannot describe memory.');
    const transformed=question.replace(/(\+?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s+(millicores?|millicpu|milliCPU|mCPU|microcores|uCPU|nanocores|nCPU)\b/g,
      (_,number,unit)=>`${convert(number,CPU[unit])} cores`);
    if (transformed===question)return null;
    const answer=await delegate(new URLSearchParams({question:transformed}));
    if(answer.ok)answer.quantity_normalization={original_question:question,normalized_question:transformed};
    return answer;
  } catch (err) {return missing(err.message);}
}
