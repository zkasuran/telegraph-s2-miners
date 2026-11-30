// RFC 8484 section 5.1 and RFC 9111 sections 4.2/5.2.2. A DNS-over-HTTPS
// observation can be returned even when it cannot safely be reused from cache.
// HTTP metadata controls reuse; it does not change the received DNS finding.
export function dnsFreshness(headers, answers, requestedAt, receivedAt) {
  const ageText = headers.get("age");
  const cacheControl = headers.get("cache-control") || "";
  const age = ageText === null ? 0 : /^\d+$/.test(ageText.trim()) ? Number(ageText) : NaN;
  const ttlValues = answers.map(answer => answer.TTL);
  const validTtls = ttlValues.every(ttl => Number.isSafeInteger(ttl) && ttl >= 0);
  let lifetime = ttlValues.length && validTtls ? Math.min(...ttlValues) : 0;
  let reusable = validTtls && Number.isSafeInteger(age) && age >= 0 &&
    Number.isFinite(requestedAt) && Number.isFinite(receivedAt) && requestedAt <= receivedAt;
  const directives = cacheControl.split(",").map(part => part.trim().toLowerCase());
  const values = name => directives.filter(part => part.split("=", 1)[0].trim() === name);
  const seconds = name => {
    const parts = values(name);
    if (!parts.length) return null;
    // Ambiguous/invalid duplicate freshness values never authorize reuse.
    if (parts.length !== 1) { reusable = false; return 0; }
    const match = parts[0].match(/^[^=]+=\s*(?:"(\d+)"|(\d+))$/);
    const value = match ? Number(match[1] ?? match[2]) : NaN;
    if (!Number.isSafeInteger(value)) { reusable = false; return 0; }
    return value;
  };
  const maxAge = seconds("max-age"), sharedMaxAge = seconds("s-maxage");
  const httpLifetime = sharedMaxAge ?? maxAge;
  if (httpLifetime !== null) lifetime = ttlValues.length ? Math.min(lifetime, httpLifetime) : httpLifetime;
  // This miner's hostname cache has always been capped at one minute.
  lifetime = Math.min(lifetime, 60);
  if (["no-store", "no-cache", "private"].some(name => values(name).length)) reusable = false;
  // An answerless policy response needs an explicit HTTP lifetime. Do not
  // invent a 60-second TTL from the other providers' unrelated answers.
  if (!ttlValues.length && httpLifetime === null) reusable = false;
  const dateText = headers.get("date");
  const date = dateText === null ? null : Date.parse(dateText);
  if (dateText !== null && !Number.isFinite(date)) reusable = false;
  const apparentAge = date === null ? 0 : Math.max(0, receivedAt - date);
  const correctedAge = Math.max(apparentAge, age * 1000 + receivedAt - requestedAt);
  const deadline = receivedAt + lifetime * 1000 - correctedAge;
  const expiresAt = reusable && Number.isFinite(deadline) && deadline > receivedAt ? deadline : receivedAt;
  return {
    http_age_seconds: Number.isSafeInteger(age) ? age : null,
    http_cache_control: cacheControl || null,
    cache_valid_until: new Date(expiresAt).toISOString(),
    cache_reusable: expiresAt > receivedAt,
  };
}
