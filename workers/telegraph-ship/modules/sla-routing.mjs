// Transport parsing only: no answer, percentage, target or compliance is generated.
import { select } from './sla-upptime.mjs';
import { selectGitlab } from './sla-gitlab.mjs';
import { selectRoot } from './sla-github-root.mjs';
import { selectMonitor } from './sla-http-monitors.mjs';
import { NAMED_PERIOD, CALENDAR_PERIOD, FIXED_DURATION_PERIOD, normalizePeriod } from './sla-period.mjs';

const SUBJECT_KEYS = ['question', 'query', 'q', 'text', 'input', 'content', 'shipment',
  'description', 'scenario', 'claim', 'message', 'details', 'sla', 'window'];
const MAX_BYTES = 8000;
const PERIOD = '(?:last (?:24 hours|[1-9]\\d{0,2} days?|[1-9]\\d? weeks?|month|year)|past (?:24 hours|[1-9]\\d{0,2} days?|[1-9]\\d? weeks?)|\\d{4}-(?:0[1-9]|1[0-2])|\\d{4}-\\d{2}-\\d{2}/\\d{4}-\\d{2}-\\d{2}|' + NAMED_PERIOD + '|' + CALENDAR_PERIOD + '|' + FIXED_DURATION_PERIOD + ')';

export function parseSubject(subject) {
  if (typeof subject !== 'string' || new TextEncoder().encode(subject).length > MAX_BYTES) return null;
  const trimmed = subject.trim();
  // A structured canonical request packaged into the registered string field.
  if (trimmed.startsWith('{')) {
    try {
      // JSON.parse ignores duplicate keys: only accept a flat exact two-key form.
      if (!/^\{\s*"(service|period)"\s*:\s*"(?:[^"\\]|\\.)*"\s*,\s*"(service|period)"\s*:\s*"(?:[^"\\]|\\.)*"\s*\}$/.test(trimmed)) return null;
      const value = JSON.parse(trimmed);
      if (Object.keys(value).length !== 2 || typeof value.service !== 'string' || typeof value.period !== 'string') return null;
      return checked(value.service, value.period);
    } catch { return null; }
  }
  const text = trimmed.toLowerCase().replace(/\s+/g, ' ').replace(/[?.]$/, '');
  // Anchored grammars prevent product-scope expansion, negation, multiple periods,
  // extra instructions, targets or supplied measurements from being discarded.
  const inquiry = new RegExp('^(?:what is|what was|report|show|measure|check|get)(?: the)?(?: measured)? (?:uptime|availability)(?: percentage)? (?:of|for) (.+?) (?:over|for|during|in)(?: the)? (' + PERIOD + ')$').exec(text);
  const brief = new RegExp('^(.+?) (?:uptime|availability)(?: percentage)? (?:over|for|during|in)(?: the)? (' + PERIOD + ')$').exec(text);
  // Equivalent possessive wording retains the same explicit scope and period.
  const possessive = new RegExp('^(?:what is|what was|report|show|measure|check|get) (.+?)[\u0027\u2019]s (?:measured )?(?:uptime|availability)(?: percentage)? (?:over|for|during|in)(?: the)? (' + PERIOD + ')$').exec(text);
  // Subject-first commands have the same service/period meaning as inquiries.
  const imperative = new RegExp('^(?:report|show|measure|check|get) (.+?) (?:measured )?(?:uptime|availability)(?: percentage)? (?:over|for|during|in)(?: the)? (' + PERIOD + ')$').exec(text);
  // A compliance inquiry still has a checkable availability component when its
  // exact monitored endpoint and period are named. Route to the existing source
  // handler; its target/compliance fields remain null without an agreement.
  // Anchoring keeps supplied targets, measurements and qualifications intact:
  // they cannot be silently removed to turn a different question into this one.
  const compliance = new RegExp('^(?:check|assess|verify|report)(?: the)? (?:sla|service-level agreement) compliance (?:of|for) (.+?) (?:over|for|during|in)(?: the)? (' + PERIOD + ')$').exec(text);
  const match = inquiry || possessive || imperative || brief || compliance;
  return match ? checked(match[1], match[2]) : null;
}

function checked(service, period) {
  period = normalizePeriod(period);
  const params = new URLSearchParams({ service, period });
  return select(params) || selectGitlab(params) || selectRoot(params) || selectMonitor(params) ? { service, period } : null;
}

export function routeLegacy(request) {
  const url = new URL(request.url);
  const subjects = SUBJECT_KEYS.flatMap(key => url.searchParams.getAll(key).filter(value => value.trim()));
  if (!subjects.length) return null;
  const parsed = subjects.length === 1 ? parseSubject(subjects[0]) : null;
  // Explicit measurement inquiries outside our verified grammar must abstain,
  // rather than letting the legacy language model fabricate a numeric answer.
  const measurementInquiry = subjects.some(text => parseSubject(text) !== null || /^(?:\s*\{|\s*(?:what|report|show|measure|check|get)\b[^\n]*(?:uptime|availability)\b|[^\n]+?\s+(?:uptime|availability)(?: percentage)?\s+(?:over|for|during|in)\s|\s*(?:check|assess|verify|report)(?: the)? (?:sla|service-level agreement) compliance (?:of|for)\s)/i.test(text));
  if (!parsed && !measurementInquiry) return null;
  if (parsed && subjects.length === 1) {
    url.searchParams.set('service', parsed.service);
    url.searchParams.set('period', parsed.period);
  } else {
    // An explicit invalid scope is rejected by the existing source handler.
    url.searchParams.set('service', '');
    url.searchParams.set('period', '');
  }
  return new Request(url, request);
}
