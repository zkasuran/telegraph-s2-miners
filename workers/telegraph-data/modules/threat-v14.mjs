import {classify,ipv4,ipv6} from './threat-v2.mjs';
import {normalizeInput} from './threat-v5.mjs';
import {threatV13} from './threat-v13.mjs';
import {enrichDns} from './dns-reputation.mjs';
import {enrichInfrastructure} from './infrastructure-reputation.mjs';

export async function threatV14(raw,deps) {
  const value=normalizeInput(raw),c=classify(value);
  const previous=await threatV13(raw,deps);
  // Preserve all existing positive publisher observations and scoped abstentions.
  if (previous.malicious===true || c.input_error || !['domain','url'].includes(c.kind) || previous.indicator_type!==c.kind) return enrichInfrastructure(previous,c);
  if (c.kind==='url' && new Set(value.match(/\bhttps?:\/\/[^\s"'<>]+/gi) || []).size!==1) return previous;
  const host=c.host || c.value;
  if (ipv4(host)!==null || ipv6(host)!==null || !/^[a-z\d.-]+$/.test(host)) return enrichInfrastructure(previous,c);
  return enrichInfrastructure(await enrichDns(previous,c,deps?.dnsOptions),c);
}
