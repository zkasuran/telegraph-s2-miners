// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Successful explicit-tax requests receive the same public name screening as
// native vendor requests. Tax validity and name-list membership remain separate.
import { verifyVat } from './vat.mjs';
import { rejectGermanVatInput } from './vat-germany-format.mjs';
import { verifyTaxIdentity } from './vendor-tax-identity.mjs';
import { warmVendorScreen, prepareVendorScreen, screenVendorName } from './vendor-screen.mjs';
import { warmNonSdnScreen, prepareNonSdnScreen, screenNonSdnName } from './vendor-nonsdn.mjs';
import { warmAliasCategories, prepareAliasCategories } from './vendor-alias-live.mjs';

const SCREEN_WAIT_MS = 1500;

function select(screens) {
  return screens.find(s => s.available && s.match) ||
    screens.find(s => s.available && s.possible_match) ||
    screens.find(s => s.available) || screens[0];
}

function describe(sdn, nonSdn) {
  const primary = !sdn.available ? 'No sufficiently recent complete OFAC SDN source is available.' :
    sdn.match ? `Exact normalized OFAC SDN primary or strong-alias name match: "${sdn.matched_name}" (SDN ID ${sdn.matched_id}; programs ${sdn.program || 'not stated'}).` :
    sdn.weak_alias_only ? `Exact normalized OFAC weak-alias candidate: "${sdn.matched_name}" (SDN ID ${sdn.matched_id}); additional identifiers require review.` :
    sdn.unclassified_alias_only ? 'An exact SDN alias candidate lacks current Treasury strength metadata; additional identifiers require review.' :
    sdn.possible_match ? 'No exact OFAC SDN name match; a partial name candidate requires review.' : 'No exact OFAC SDN name match.';
  const other = !nonSdn.available ? 'The complete OFAC consolidated non-SDN source is unavailable or expired.' :
    nonSdn.match ? `Exact OFAC consolidated non-SDN name match: "${nonSdn.matched_name}" (ID ${nonSdn.matched_id}; programs ${nonSdn.program || 'not stated'}); program-specific restrictions require review.` :
    nonSdn.possible_match ? 'A partial OFAC consolidated non-SDN name candidate requires review.' : 'No exact OFAC consolidated non-SDN name match.';
  return primary + ' ' + other + ' Name screening does not establish listed identity, beneficial ownership or legal clearance; VAT validity remains the separate tax-register observation.';
}

export function appendTaxScreen(result, sdn, nonSdn, names, refreshIncomplete = false) {
  if (result.status !== 200) return result;
  const vat = result.body;
  const review = Boolean(refreshIncomplete || !sdn.available || !nonSdn.available || sdn.match ||
    sdn.possible_match || nonSdn.match || nonSdn.possible_match);
  const body = {...vat,
    sanctions_checked: Boolean(sdn.available),
    non_sdn_checked: Boolean(nonSdn.available),
    sanctions: {...sdn, screened_names: names, non_sdn: nonSdn},
    sanctions_flagged: sdn.available ? Boolean(sdn.match) : null,
    sanctions_review_required: review,
    ...(review ? {review_required: true} : {}),
    ...(refreshIncomplete ? {sanctions_refresh_incomplete: true} : {}),
    sanctions_scope: 'OFAC SDN and consolidated non-SDN primary/alias name screening only; separate from tax validity and identity confirmation',
    summary: String(vat.summary || '').replace(/\s*No sanctions check was performed\.?/g, '').trim() + ' ' + describe(sdn, nonSdn) +
      (refreshIncomplete ? ' Screening preparation did not complete successfully within the response budget; review is required.' : ''),
    attribution: String(vat.attribution || '') + ' OFAC list data: US Treasury, republished by US Department of Commerce ITA (US Government works, 17 USC 105(a)); exact/partial normalized name candidates, not identity or legal clearance.'};
  // Keep the sourced answer visible before detailed provenance at bounded
  // model/context limits. This changes JSON property order only: validity,
  // caveats, register observations, screening and every field remain literal.
  return {status: result.status, body: {
    intent: body.intent, vendor: body.vendor, vat_number: body.vat_number,
    valid: body.valid, verdict: body.verdict, summary: body.summary,
    registered_name: body.registered_name, registered_address: body.registered_address,
    ...body}};
}

export async function verifyTaxWithScreen(tax, lei, fetchJson, ctx) {
  // A structurally impossible identifier needs no registry lookup or identity
  // association. Keep its conclusive negative separate from all source screens.
  const malformedGerman = rejectGermanVatInput(tax);
  if (malformedGerman) return malformedGerman;
  // Begin shared-cache hydration while the independent tax register is read.
  // Existing refresh throttles deduplicate source requests; no per-vendor fetch.
  warmVendorScreen(ctx); warmNonSdnScreen(ctx); warmAliasCategories(ctx);
  const result = await verifyTaxIdentity(await verifyVat(tax), lei, fetchJson);
  if (result.status !== 200) return result;
  const vat = result.body;
  const names = [...new Set([vat.vendor, vat.registered_name].filter(n => typeof n === 'string' && n.trim()))];
  if (!names.length) return result;
  // Required tax and identity evidence already passed. Warmers keep refreshes
  // on ctx.waitUntil; a slow independent screen must not hold the VAT result.
  let timer;
  let ready;
  try {
    ready = await Promise.race([
      Promise.all([prepareVendorScreen(ctx), prepareNonSdnScreen(ctx), prepareAliasCategories(ctx)]).then(() => true, () => false),
      new Promise(resolve => { timer = setTimeout(() => resolve(false), SCREEN_WAIT_MS); }),
    ]);
  } finally { clearTimeout(timer); }
  const sdn = select(names.map(n => screenVendorName(n, ctx)));
  const nonSdn = select(names.map(n => screenNonSdnName(n)));
  return appendTaxScreen(result, sdn, nonSdn, names, !ready);
}
