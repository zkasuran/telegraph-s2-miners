// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// The NVD public website's own JSON transport, observed in its linked frontend.
// Only the response envelope changes; every assessment and CVE field is literal.
import {nvdWithFallback} from './nvd-fallback.mjs';

const ENDPOINT = 'https://nvd.nist.gov/public/service/rest/json/nvd/cve/search/results';

export function publicGrid(data, cve, now = Date.now()) {
  if (!Array.isArray(data?.response) || data.response.length !== 1) return null;
  const response = data.response[0], grid = response?.grid;
  if (data.error || response.error || response.messages?.some(m => m?.messageType === 3)) return null;
  if (grid?.format !== 'NVD_CVE' || grid.version !== '2.0' || grid.totalResults !== 1 ||
      !Array.isArray(grid.vulnerabilities) || grid.vulnerabilities.length !== 1 ||
      grid.vulnerabilities[0]?.cve?.id !== cve) return null;
  // NVD's timestamp is UTC without a suffix in the published response. An HTTP
  // refresh must not renew a stale server-side snapshot or a future timestamp.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z?$/.test(grid.timestamp || '')) return null;
  const at = Date.parse(grid.timestamp.endsWith('Z') ? grid.timestamp : grid.timestamp + 'Z');
  if (!Number.isFinite(at) || at > now + 60000 || now - at >= 900000) return null;
  return grid;
}

export async function nvdPublicFirst(cve, options) {
  if (!/^CVE-\d{4}-\d{4,19}$/.test(cve)) throw new Error('invalid CVE');
  const url = `${ENDPOINT}?cveId=${encodeURIComponent(cve)}`;
  const deadline = Date.now() + 18000;
  const observed = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new Error('NVD source deadline exceeded');
      const result = await options.sourceJson(url, {
        ttl: 300, nvd: true, timeoutMs: Math.min(attempt === 0 ? 8000 : 5000, remaining), attemptLimit: 1,
        validate: data => {
          const grid = publicGrid(data, cve);
          return !!grid && options.validate(grid);
        },
        invalidError: data => {
          const grid = publicGrid(data, cve);
          return grid ? options.invalidError(grid) : null;
        }
      });
      return {data: publicGrid(result.data, cve), at: result.at, url,
        distribution: {status: 'direct_website', publisher: 'NVD', source: url,
          public_page: `https://nvd.nist.gov/vuln/detail/${cve}`,
          snapshot_timestamp: result.data.response[0].grid.timestamp,
          ...(attempt ? {transport_attempts: attempt + 1, prior_transport_errors: observed} : {}),
          note: 'Unchanged NVD CVE record from the JSON endpoint used by the public NVD website. Primary/Secondary labels and CVSS versions are preserved. Not endorsed or certified by NVD.'}};
    } catch (error) {
      // Producer refusals, malformed/stale evidence and rate limits are terminal.
      // Only a transport outage receives one paced same-source retry. Preserve
      // the former three-NVD-call maximum by disabling the legacy API retry below.
      if (error.record || error.retryable === false || error instanceof SyntaxError ||
          error.message === 'source_rate_limited') throw error;
      observed.push({source: url, status: 'unavailable', reason: String(error.message).slice(0, 160)});
      if (attempt === 0) {
        if (deadline - Date.now() <= 1000) break;
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  }
  try {
    return await nvdWithFallback(cve, {...options, retryLegacy: false, sourceJson: (source, settings) => {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new Error('NVD source deadline exceeded');
      return options.sourceJson(source, {...settings, timeoutMs: Math.min(settings.timeoutMs || 6000, remaining)});
    }});
  } catch (finalError) {
    finalError.source_attempts = [...observed, ...(finalError.source_attempts || [])];
    throw finalError;
  }
}
