// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// On-demand redistribution of unchanged NVD records. No alternate assessments.
const ROOT = 'https://raw.githubusercontent.com/fkie-cad/nvd-json-data-feeds/main/';
const META = ROOT + 'README.md';
const MAX_SYNC_AGE = 3 * 3600000;
let metadata, pending, cooldown = 0;

export function mirrorUrl(cve) {
  if (!/^CVE-\d{4}-\d{4,19}$/.test(cve)) throw new Error('invalid CVE');
  return `${ROOT}CVE-${cve.split('-')[1]}/${cve.slice(0, -2)}xx/${cve}.json`;
}

export function parseMirrorMetadata(text, now = Date.now()) {
  const value = heading => text.match(new RegExp(heading + '\\s*```plain\\s*([^`]+)```'))?.[1].trim();
  const syncedAt = value('### Last Repository Update');
  const watermark = value('### Most recent CVE Modification Timestamp synchronized with NVD');
  const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{1,6}\+00:00$/;
  if (!timestamp.test(syncedAt || '') || !timestamp.test(watermark || '')) throw new Error('invalid mirror synchronization metadata');
  const syncedMs = Date.parse(syncedAt), watermarkMs = Date.parse(watermark);
  if (!Number.isFinite(syncedMs) || !Number.isFinite(watermarkMs) || watermarkMs > syncedMs ||
      now < syncedMs || now - syncedMs >= MAX_SYNC_AGE) throw new Error('stale or future mirror synchronization');
  return {syncedAt, watermark, at: now};
}

async function synchronization() {
  const now = Date.now();
  if (metadata && now >= metadata.at && now - metadata.at < 300000 &&
      now >= Date.parse(metadata.syncedAt) && now - Date.parse(metadata.syncedAt) < MAX_SYNC_AGE) return metadata;
  if (pending) return pending;
  if (cooldown > now) throw new Error('mirror metadata cooling down');
  pending = (async () => {
    const signal = AbortSignal.timeout(1500);
    const response = await fetch(META, {headers: {'User-Agent': 'Telegraph-CodeWire-triage/19.0 (zkasuran; NVD mirror audit)', accept: 'text/plain'}, redirect: 'manual', signal});
    if (!response.ok || !response.body) throw new Error('mirror metadata unavailable');
    const reader = response.body.getReader(), decoder = new TextDecoder('utf-8', {fatal: true});
    let text = '', size = 0;
    try {
      while (true) {
        const {value, done} = await reader.read();
        if (signal.aborted) throw new Error('mirror metadata deadline exceeded');
        if (done) break;
        size += value.byteLength;
        if (size > 256000) throw new Error('mirror metadata too large');
        text += decoder.decode(value, {stream: true});
      }
      text += decoder.decode();
      metadata = parseMirrorMetadata(text);
      return metadata;
    } catch (error) {
      void reader.cancel().catch(() => {});
      throw error;
    } finally { reader.releaseLock(); }
  })();
  try { return await pending; }
  catch (error) { cooldown = Date.now() + 30000; throw error; }
  finally { pending = null; }
}

export async function nvdWithFallback(cve, {sourceJson, validate, invalidError, retryLegacy = true}) {
  const url = `https://services.nvd.nist.gov/rest/json/cves/2.0?cveIds=${encodeURIComponent(cve)}`;
  // NVD's current documentation explicitly deprecates cveId in favor of cveIds.
  // Request this same single identity with the supported parameter first; retain
  // one legacy transport retry within the original two-call maximum. Both
  // responses must pass identical identity/Primary metric validation.
  const deadline = Date.now() + 18000;
  let directError;
  try {
    const result = await sourceJson(url, {ttl: 900, nvd: true, timeoutMs: 16000, attemptLimit: 1, validate, invalidError});
    return {...result, url, distribution: {status: 'direct_api'}};
  } catch (error) {
    // A directly observed missing/rejected/invalid producer record is authoritative.
    // Never use a lagged mirror to contradict it or substitute another metric.
    if (error.message === 'required_metric_unavailable' || error.retryable === false || error instanceof SyntaxError) throw error;
    directError = error;
  }
  try {
    const sync = await synchronization();
    const source = mirrorUrl(cve);
    const envelope = record => ({vulnerabilities: [{cve: record}]});
    const result = await sourceJson(source, {ttl: 300, timeoutMs: 1500,
      validate: record => validate(envelope(record)), invalidError: record => invalidError(envelope(record))});
    const modified = Date.parse(result.data.lastModified);
    if (!Number.isFinite(modified) || modified > Date.parse(sync.syncedAt)) throw new Error('mirror record exceeds synchronization timestamp');
    return {data: envelope(result.data), at: result.at, url: source,
      distribution: {status: 'community_mirror', publisher: 'NVD', distributor: 'Fraunhofer FKIE Cyber Analysis and Defense',
        direct_api: url, direct_api_status: 'unavailable', source, metadata_source: META,
        synchronized_at: sync.syncedAt, modification_watermark: sync.watermark,
        metadata_fetched_at: new Date(sync.at).toISOString(),
        note: 'Unchanged NVD record via a community mirror synchronized every two hours; may lag the direct API. Synchronization metadata must be younger than three hours. Not endorsed or certified by NVD.'}};
  } catch {
    // A caller that already retried the public website has used two of the
    // original three NVD reservations. Do not add a fourth direct-source call.
    if (!retryLegacy) throw directError;
    // Preserve a second paced direct attempt when the mirror is unusable. The
    // fallback's sequential I/O supplies the wait after a timeout; quick failures
    // retain a one-second backoff. No more direct API calls than the old handler.
    await new Promise(resolve => setTimeout(resolve, 1000));
    if (Date.now() >= deadline) throw directError;
    const retryUrl = `https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${encodeURIComponent(cve)}`;
    const result = await sourceJson(retryUrl, {ttl: 900, nvd: true,
      timeoutMs: Math.min(6000, deadline - Date.now()), attemptLimit: 1, validate, invalidError});
    return {...result, url: retryUrl, distribution: {status: 'direct_api'}};
  }
}
