// Request-local response metadata. Weak references cannot outlive the response.
// Reuse the actual verified object inside our wrapper graph instead of repeatedly
// copying/decoding the same large JSON body. The public response stays identical.
const answers = new WeakMap();

export function rememberAnswer(response, body) {
  answers.set(response, body);
  return response;
}

export async function readAnswer(response) {
  if (answers.has(response)) return answers.get(response);
  const body = await response.clone().json();
  answers.set(response, body);
  return body;
}
