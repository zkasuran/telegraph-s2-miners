// BRREG NLOD 2.0 dated name records, linked to an exact national identifier.
// No fuzzy names, inferred renames, date-based winner selection or new facts.
import { identityNameKey } from './vendor-identity.mjs';

function calendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const ms = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10) === value ? value : null;
}
function registryDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) return null;
  const iso = value.replace(' ', 'T') + 'Z';
  const ms = Date.parse(iso);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,19) === iso.slice(0,19)
    ? calendarDate(value.slice(0,10)) : null;
}

export function datedNorwegianNameLink(document, vat, entity, updatedAt, observedAt) {
  const id = String(vat.registration_number || '');
  if (!/^\d{9}$/.test(id) || document?.organisasjonsnummer !== id ||
      document.respons_klasse !== 'Enhet' || document.slettedato ||
      identityNameKey(document.navn) !== identityNameKey(vat.registered_name) ||
      typeof document.registrertIMvaregisteret !== 'boolean' || document.registrertIMvaregisteret !== vat.valid ||
      !Array.isArray(document.historiskeNavn) || document.historiskeNavn.length > 100 ||
      entity?.jurisdiction !== 'NO' || !['RA000472','RA000473'].includes(entity.registeredAt?.id) ||
      String(entity.registeredAs || '').replace(/\s+/g,'') !== id) return null;
  if (typeof updatedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(updatedAt) ||
      !Number.isFinite(Date.parse(updatedAt))) return null;
  const updated = calendarDate(updatedAt.slice(0,10));
  const observed = typeof observedAt === 'string' && calendarDate(observedAt.slice(0,10));
  if (!updated || !observed || updated > observed) return null;
  const ms = Date.parse(updated + 'T00:00:00Z');
  const previous = new Date(ms - 86400000).toISOString().slice(0,10);
  const next = new Date(ms + 86400000).toISOString().slice(0,10);
  const matches = document.historiskeNavn.filter(n => {
    const from = registryDate(n?.fraDato), until = registryDate(n?.tilDato);
    return typeof n?.navn === 'string' && identityNameKey(n.navn) === identityNameKey(entity.legalName?.name) &&
      from && until && from < until && until < observed && previous >= from && next < until;
  });
  if (matches.length !== 1) return null;
  const n = matches[0];
  return {registration_number:id, current_registered_name:document.navn,
    former_registered_name:n.navn, former_name_from:n.fraDato, former_name_until:n.tilDato,
    lei_record_last_updated:updatedAt,
    basis:'exact_registration_identifier_and_dated_national_former_name',
    date_comparison:'GLEIF record-update UTC calendar day, including adjacent-day margin, lies strictly within the closed BRREG former-name period; no BRREG sub-day timezone is assumed',
    scope:'Published historical-name association for the same national identifier; not a current LEI renewal, entity-status clearance or inferred rename date'};
}
