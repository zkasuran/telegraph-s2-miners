// Reuse completed primary-source answers only; never change scientific content.
export function verifiedCachedAnswer(saved, parsed, maxAgeSeconds, layer, now = Date.now()) {
  const captured = Date.parse(saved?.as_of), age = (now - captured) / 1000;
  if (!saved || saved.intent !== 'RESEARCH_SYNTHESIS_GENERAL' || saved.question !== parsed.question ||
      !Number.isFinite(age) || age < 0 || age >= maxAgeSeconds || saved.source_fallback?.used ||
      new Date(captured).toISOString().slice(0, 10) !== new Date(now).toISOString().slice(0, 10) ||
      typeof saved.answer !== 'string' || !saved.answer || saved.summary !== saved.answer ||
      typeof saved.brief !== 'string' || !saved.brief || [...saved.brief].length > 80 ||
      !Array.isArray(saved.studies) || !saved.studies.length ||
      !Array.isArray(saved.sources) || !Array.isArray(saved.verification) ||
      saved.source_count !== saved.studies.length || saved.source_count !== saved.sources.length ||
      new Set(saved.studies.map(p => p.doi)).size !== saved.source_count ||
      new Set(saved.sources).size !== saved.source_count ||
      (parsed.requested_source_count !== undefined && saved.source_count !== parsed.requested_source_count)) return null;
  if (!saved.studies.every(p => p.doi && p.url === 'https://doi.org/' + p.doi &&
      saved.sources.includes(p.url) && p.conclusion && p.permission_text && p.primary_url &&
      (/creativecommons\.org\/licenses\/by\/[0-9.]+/.test(p.licence || '') ||
       p.licence === 'CC BY (version unspecified in primary permissions)') &&
      !/non.commercial|no.deriv|share.alike|licenses\/by-(?:nc|nd|sa)/i.test(p.permission_text) &&
      saved.verification.some(v => v.doi === p.doi && v.doi_agrees && v.title_agrees && v.year_agrees))) return null;
  return {...saved, synthesis_cache: {hit: true, cache_layer: layer,
    age_seconds: Math.floor(age), max_age_seconds: maxAgeSeconds, captured_at: saved.as_of}};
}
