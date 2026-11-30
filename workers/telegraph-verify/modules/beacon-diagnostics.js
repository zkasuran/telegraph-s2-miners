// Explicit absence is different from a missing diagnostic. These are failures
// observed while building the attached record, not a provider health census.
export function withBeaconDiagnostics(answer) {
  const errors = answer.unavailable_providers;
  if (!Array.isArray(errors)) return answer;
  return {
    ...answer,
    unavailable_providers: {
      status: errors.length ? "failures_observed" : "none_observed",
      count: errors.length,
      errors,
      scope: "Provider attempts underlying this observation; unattempted providers are not assessed. Cached observations retain their original diagnostics."
    }
  };
}
