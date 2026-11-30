// Parse complete request operations, never scientific facts or source text.
// Keep the old whole-question validation and retrieval/permission gates intact.
import { synthesisRequest, researchSynthesis as sourceSynthesis } from './synthesis.mjs';

export function synthesisOperation(raw) {
  const original = synthesisRequest(raw).question;
  const courtesy = '(?:(?:can|could|would)\\s+you\\s+)?(?:please\\s+)?';
  const operation = '(?:' +
    // "Regarding" and "concerning" are relation words in a complete request
    // preamble, not required tokens in every article. Never remove them from
    // an unrecognized scientific subject or from the preserved subject tail.
    '(?:synthesi[sz]e|summari[sz]e|review)\\s+(?:the\\s+)?(?:(?:research|scientific)\\s+)?(?:evidence|research|literature|studies|findings)\\s+(?:regarding|concerning)' +
    '|(?:synthesi[sz]e|summari[sz]e|review)\\s+what\\s+(?:the\\s+)?(?:(?:research|scientific)\\s+)?(?:research|evidence|literature)\\s+(?:says|concludes)\\s+about' +
    '|(?:give|provide)\\s+(?:me\\s+)?(?:a\\s+)?(?:research|literature|evidence)\\s+(?:synthesis|summary|overview)\\s+(?:on|about|regarding|concerning)' +
    '|what\\s+do\\s+(?:the\\s+)?(?:(?:research|scientific)\\s+)?studies\\s+say\\s+about' +
    '|combine\\s+(?:the\\s+)?(?:findings|evidence|conclusions)\\s+from\\s+(?:multiple\\s+)?studies\\s+(?:on|about|for)' +
    '|' +
    // A complete nested operation is request syntax, not a requirement that a
    // title or abstract contain "give", "overview", "has" or "found".
    // Preserve the complete scientific tail, including dates and presentation.
    '(?:synthesi[sz]e|summari[sz]e|review)\\s+what\\s+(?:the\\s+)?(?:(?:research|scientific)\\s+)?studies\\s+have\\s+(?:found|concluded)\\s+(?:on|about|for)' +
    '|(?:synthesi[sz]e|summari[sz]e|review)\\s+(?:the\\s+)?(?:key|main)\\s+(?:(?:research|scientific)\\s+)?findings\\s+from\\s+(?:multiple\\s+)?studies\\s+(?:on|about|for)' +
    '|(?:give|provide)\\s+(?:me\\s+)?(?:an\\s+overview|a\\s+(?:summary|synthesis))\\s+of\\s+what\\s+(?:the\\s+)?research\\s+has\\s+(?:found|concluded)\\s+(?:on|about|for)' +
    '|what\\s+does\\s+(?:the\\s+)?available\\s+(?:research\\s+evidence|scientific\\s+evidence|research|evidence|literature)\\s+(?:say|tell\\s+us|conclude)\\s+about' +
    '|'+
    '(?:synthesi[sz]e|summari[sz]e|review)\\s+(?:the\\s+)?(?:key|main)\\s+(?:(?:research|scientific)\\s+)?findings\\s+(?:on|about|for)' +
    '|(?:synthesi[sz]e|summari[sz]e|review)\\s+(?:the\\s+)?findings\\s+(?:across|from)\\s+(?:multiple\\s+)?studies\\s+(?:on|about|for)' +
    '|what\\s+are\\s+the\\s+(?:key|main)\\s+(?:(?:research|scientific)\\s+)?findings\\s+(?:on|about|for)' +
    '|(?:give|provide)\\s+(?:me\\s+)?(?:an\\s+overview|a\\s+(?:summary|synthesis))\\s+of\\s+(?:the\\s+)?findings\\s+from\\s+(?:multiple\\s+)?studies\\s+(?:on|about|for)' +
    // Complete interrogative operations: "us", "conclude" and "explain" are
    // instruction words here, not requirements on a scientific abstract. Only
    // consume the anchored operation, keeping the entire substantive tail.
    '|what\\s+does\\s+(?:the\\s+)?(?:(?:research|scientific)\\s+)?(?:evidence|research|literature)\\s+(?:tell\\s+us|conclude)\\s+about' +
     '|what\\s+do\\s+(?:the\\s+)?(?:studies|findings)\\s+tell\\s+us\\s+about' +
     // These are complete findings interrogatives, not requirements that every
     // scientific title/abstract contain "have", "found" or "conclude". Keep
     // the entire subject, population, date and presentation tail verbatim.
     '|what\\s+have\\s+(?:the\\s+)?(?:(?:research|scientific)\\s+)?studies\\s+(?:found|concluded)\\s+(?:on|about|for)' +
     '|what\\s+do\\s+(?:the\\s+)?(?:(?:research|scientific)\\s+)?studies\\s+conclude\\s+(?:on|about|for)' +
    '|what\\s+conclusions\\s+can\\s+we\\s+draw\\s+from\\s+(?:the\\s+)?(?:(?:research|scientific)\\s+)?(?:evidence|research|literature|studies)\\s+(?:on|about|for)' +
    '|explain\\s+what\\s+(?:the\\s+)?(?:(?:research|scientific)\\s+)?(?:evidence|research|literature)\\s+(?:says|concludes)\\s+about' +
    ')(?:\\s+|$)';
  const prefix = original.match(new RegExp('^' + courtesy + operation, 'i'));
  if (!prefix) return {question: original, normalized_question: original};
  const subject = original.slice(prefix[0].length);
  if (!subject.trim() || /^[.!?]+$/.test(subject.trim())) throw new TypeError('Supply the subject after the synthesis instruction.');
  return {question: original, normalized_question: 'Synthesize research evidence on ' + subject,
    operation_prefix: prefix[0].trim(), subject};
}

export async function researchSynthesis(raw) {
  const operation = synthesisOperation(raw);
  const value = await sourceSynthesis(operation.normalized_question);
  if (!operation.operation_prefix) return value;
  // The normalized text is a retrieval request, not an answer. All scientific
  // prose and bibliography are returned unchanged from the verified source route.
  return {...value, question: operation.question,
    request_interpretation: {...value.request_interpretation, question: operation.question,
      synthesis_preamble: operation.operation_prefix,
      operation_normalization: {method: 'complete anchored synthesis-operation grammar',
        operation_prefix: operation.operation_prefix, subject_preserved_verbatim: operation.subject,
        normalized_question: operation.normalized_question}}};
}
