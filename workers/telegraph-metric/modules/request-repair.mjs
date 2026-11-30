// Registered MetricWire YAML explicitly accepts a whole question in `city`.
// Forward that form to the existing question parser rather than a literal-city
// geocoder. Keep the source, units, averaging window and withholding policy.
export function normalizeAQIRequest(request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  if (request.method !== 'GET' || !(path === '/aqi' || path.startsWith('/aqi/'))) return request;
  const city = url.searchParams.get('city');
  if (!city || !/\b(?:aqi|air\s+quality(?:\s+index)?)\b/i.test(city)) return request;
  // An already supplied distinct question can contain another city or date.
  // Do not discard it and silently select one of two conflicting requests.
  const question = ['question', 'query', 'q'].map(k => url.searchParams.get(k)).find(Boolean);
  if (question && question.trim() !== city.trim()) throw new Error('Conflicting city-question and question parameters. Supply one city or one complete question.');
  url.searchParams.delete('city');
  url.searchParams.delete('query');
  url.searchParams.delete('q');
  url.searchParams.set('question', city);
  return new Request(url, request);
}
