// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Whole-source sentence extraction. No language model or external fact generation.
import { exactCountSelection } from './exact-count.mjs';
const STOP = new Set("a an and are as at be been being but by can could did do does for from had has have he her hers him his how i if in into is it its may might more most no not of on or our out over she should so some than that the their them then there these they this those through to too under up us was we were what when where which while who will with would you your".split(" "));
const NUMBER = { one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8 };
// Counts are recognized only in instruction grammar, never rewritten in source.
const SMALL = {...NUMBER,zero:0,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19};
const TENS = {twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
const UNIT_COUNT = "(?:one|two|three|four|five|six|seven|eight|nine)";
const LOW_COUNT = "(?:(?:"+Object.keys(TENS).join("|")+")(?:[\\s-]+"+UNIT_COUNT+")?|(?:"+Object.keys(SMALL).join("|")+"))";
const HUNDRED_COUNT = "(?:"+UNIT_COUNT+"[\\s-]+hundred(?:[\\s-]+(?:and[\\s-]+)?"+LOW_COUNT+")?|"+LOW_COUNT+")";
const WORD_COUNT = "(?:[0-9]{1,4}|single|"+UNIT_COUNT+"[\\s-]+thousand(?:[\\s-]+(?:and[\\s-]+)?"+HUNDRED_COUNT+")?|"+HUNDRED_COUNT+")";
function wordCountLimit(value) {
  if (/^[0-9]+$/.test(value)) return Number(value);
  let total=0,group=0;
  for (const token of value.toLowerCase().split(/[ -]+/)) {
    if (token==="and") continue;
    if (token==="single") group+=1;
    else if (token==="hundred") group*=100;
    else if (token==="thousand") {total+=group*1000;group=0;}
    else group+=SMALL[token] ?? TENS[token];
  }
  return total+group;
}
const SEGMENTER = new Intl.Segmenter("en", { granularity:"sentence" });
const ABBREVIATION = /\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|e\.g|i\.e|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|a\.m|p\.m|U\.S|U\.K)\.$/i;
// Danda and double danda are sentence terminators in Indic prose. Intl already
// segments these boundaries; the eligibility check must accept them as well.
// A publisher may append an ASCII smile to an already terminated sentence.
// Recognize the observed ":)" suffix only after punctuation and horizontal space;
// keep the entire original span, and do not admit an unpunctuated fragment.
// U+0589 ARMENIAN FULL STOP is a Unicode STerm boundary already segmented by
// Intl. Accept the original terminator without treating ASCII colons as prose
// endings or rewriting the source's punctuation, offsets, or lexical weights.
const SENTENCE_END = /[.!?。！？।॥։][”"’')\]」』）】]?(?:[ \t]+:\))?$/;
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const CJK_WORDS = new Intl.Segmenter("ja", { granularity:"word" });
const REPORT_HEADING = /^(?:abstract|executive summary|introduction|summary|conclusions?|references(?: cited)?|acknowledgments?|contents)$/i;
// A format prefix is transport syntax only when followed by a summary command.
// Counted adjectives are task syntax too: "write a two-sentence summary".
// Recognition stays anchored to a summary command; source words are never rewritten.
const SUMMARY_MODIFIER = String.raw`(?:(?:short|brief|concise|factual|executive)\s+|${WORD_COUNT}[\s-]+(?:sentences?|bullets?|bullet\s+points?)\s+)`;
// "Provide me with a summary" is the same task as "provide me a summary".
// Keep "with" scoped to provide+me so publisher prose is not broadly reclassified.
const TASK = new RegExp(String.raw`^\s*(?:(?:in|using|as)\s+(?:(?:exactly|at\s+most|no\s+more\s+than|no\s+longer\s+than|up\s+to|fewer\s+than|under)\s+)?${WORD_COUNT}[\s-]+(?:sentences?|bullets?|bullet\s+points?|words?)(?:\s+or\s+(?:less|fewer))?\s*,\s*)?(?:(?:can|could|would|will)\s+you\s+)?(?:please\s+)?(?:summari[sz]e\b|(?:provide\s+(?:me\s+(?:with\s+)?)?|(?:write|give|create|produce)\s+(?:me\s+)?)(?:(?:a|an)\s+)?${SUMMARY_MODIFIER}*summary\b)`, "i");
const DEPENDENT = /^(?:[“"‘']?\s*)(?:these|those|this|that|they|it|their|its|the pair|such|at the same time|in particular|in addition|for example|however|nevertheless|instead|therefore)\b/i;
// A fronted concession can hide the same unresolved main-clause pronoun.
// Preserve its source antecedent using the existing recursive closure policy.
const CONCESSIVE_REFERENCE = /^(?:although|though|even though|while)\b[^.!?]*,\s*(?:they|it|these|those|this|that|their|its)\b/i;
const QUALIFIED = /\b(?:likely|unlikely|uncertain|uncertainty|no clear[- ]cut|no direct|not necessarily|cannot establish|does not prove|inconclusive|may|might|could|potential|preliminary|apparent)\b/i;
const STRONG = /\b(?:ruled out|proves?|definitively|conclusively|certainly|guarantees?)\b/i;
function words(text) {
  // A vowel sign/combining accent belongs to its preceding letter, not a word
  // boundary. Preserve original text and keep the existing hyphen/Latin policy.
  const tokens=text.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:['’.-][\p{L}\p{N}][\p{L}\p{N}\p{M}]*)*/gu) || [];
  // Whitespace/Latin tokenization treats a whole Japanese clause as one word.
  // Dictionary segmentation is confined to CJK-containing tokens; historical
  // Latin-script budgets, hyphenated words and lexical weights stay exact.
  return tokens.flatMap(t=>CJK.test(t)?[...CJK_WORDS.segment(t)].filter(s=>s.isWordLike).map(s=>s.segment):[t]);
}
function terms(text) { return words(text.toLowerCase()).filter(t => t.length>(CJK.test(t)?1:2) && !STOP.has(t)); }
function count(value) { return value.toLowerCase()==="single" ? 1 : NUMBER[value.toLowerCase()] || Number(value); }
function focusTerms(task) {
  // Read an explicit focus clause from task syntax only. Do not treat arbitrary
  // source words, format budgets or inferred topic synonyms as a focus request.
  const clause=task.match(/\b(?:focus(?:ing)?\s+on|with\s+a\s+focus\s+on)\s+([^.!?;:\n]+)/i);
  if (!clause) return new Set();
  const topic=clause[1].replace(new RegExp(String.raw`\s+(?:in|using|as|with|and)\s+(?:(?:exactly|at\s+most|no\s+more\s+than|under|up\s+to)\s+)?${WORD_COUNT}[\s-]+(?:sentences?|bullets?|words?)\b.*$`, "i"),"");
  return new Set(terms(topic));
}
// A valid JSON illustration in a recognized task is transport syntax. Its
// internal colons, periods and line wraps must not start the source passage or
// end a format command. Invalid/unbalanced JSON keeps the legacy delimiter rule.
function jsonEnvelopeEnd(value,start) {
  const stack=[];
  let quoted=false,escaped=false;
  for (let i=start;i<value.length;i++) {
    const c=value[i];
    if (quoted) {
      if (escaped) escaped=false;
      else if (c==="\\") escaped=true;
      else if (c==='"') quoted=false;
      continue;
    }
    if (c==='"') {quoted=true;continue;}
    if (c==="{" || c==="[") stack.push(c);
    else if (c==="}" || c==="]") {
      if (stack.pop()!==(c==="}"?"{":"[")) return -1;
      if (!stack.length) {
        try {JSON.parse(value.slice(start,i+1));return i+1;}
        catch {return -1;}
      }
    }
  }
  return -1;
}
function outsideJsonIndex(value,start,delimiters) {
  for (let i=start;i<value.length;i++) {
    if (value[i]==="{" || value[i]==="[") {
      const end=jsonEnvelopeEnd(value,i);
      if (end>=0) {i=end-1;continue;}
    }
    if (delimiters.includes(value[i])) return i;
  }
  return -1;
}
function outputFormat(task) {
  // Read output commands from task syntax only, not JSON/source prose. Support
  // sentence-string arrays and the summary-string object without inventing keys.
  // The existing registered signal remains a string, containing valid JSON when
  // explicitly requested. Unknown shapes and negated commands retain prose.
  const command=/(?:^|[.!?;\n])\s*(?:please\s+)?(?:return|output|respond\s+with|format\s+(?:the\s+)?(?:summary|answer)\s+as)\s+(?:only\s+)?(?:a\s+)?JSON\s+(object|array)\b/ig;
  let format=null;
  for (const match of task.matchAll(command)) {
    // A line-wrapped negation is not a new positive output command.
    if (/\b(?:not|never)\s*$/i.test(task.slice(0,match.index))) continue;
    const start=match.index+match[0].length;
    const stop=outsideJsonIndex(task,start,".!?;\n");
    let detail=task.slice(start,stop<0?task.length:stop).trim();
    // Accept an illustration only of the already supported summary-string
    // object. Never copy its value, invent keys, or infer arbitrary schemas.
    if (match[1].toLowerCase()==="object") {
      const example=detail.match(/(?:^|\s)(\{[\s\S]*\})\s*$/);
      if (example) {
        try {
          const schema=JSON.parse(example[1]);
          if (Object.keys(schema).length!==1 || typeof schema.summary!=="string") continue;
          detail=detail.slice(0,example.index).trim();
        } catch {continue;}
      }
    }
    if (match[1].toLowerCase()==="array" && (!detail || /^of\s+(?:sentence\s+strings|sentences|strings)\s*$/i.test(detail))) format="json-array";
    if (match[1].toLowerCase()==="object" && (!detail || /^with\s+(?:a\s+)?["']?summary["']?\s+(?:string|field)\s*$/i.test(detail))) format="json-object";
  }
  return format;
}
function formatContinuationEnd(value,start) {
  // A supported output directive on the immediately following task line is
  // still instruction syntax. Do not cross a blank paragraph, consume unknown
  // schemas/negations, or discard prose following a directive on the same line.
  // JSON illustrations retain their balanced-envelope delimiter handling.
  const prefix=value.slice(start).match(/^[ \t]*(?:[.!?;][ \t]*)?\r?\n[ \t]*/);
  if (!prefix) return start;
  const commandStart=start+prefix[0].length;
  const stop=outsideJsonIndex(value,commandStart,".!?;:\r\n");
  const end=stop<0?value.length:stop;
  if (!outputFormat(value.slice(commandStart,end))) return start;
  if (stop>=0 && ".!?;".includes(value[stop])) {
    if (!/^[ \t]*(?=\r?\n|:|$)/.test(value.slice(stop+1))) return start;
    return stop+1;
  }
  return end;
}
function instructions(text) {
  // Output commands use line boundaries as instruction separators. Preserve
  // them for format parsing before folding whitespace for numeric budgets.
  const format=outputFormat(text);
  // Normalize the instruction only: source bytes and offsets must not change.
  text=text.replace(/\s+/g," ");
  const number = "(one|single|two|three|four|five|six|seven|eight|[1-8])";
  // Prefix/suffix ceilings are bounds, not exact counts. In particular,
  // "a maximum of two sentences" can truthfully be satisfied by one sentence.
  const bound = "(?:(no more than|no longer than|not more than|not longer than|at most|up to|under|fewer than|not exceeding|(?:do|must) not exceed|maximum(?: of)?|max\\.?(?: of)?) )?";
  const suffix = "((?: or (?:less|fewer))|(?: (?:maximum|max\\.?)))?";
  const sentence = text.match(new RegExp("\\b"+bound+number+"[- ]sentences?\\b"+suffix,"i"));
  const bullets = text.match(new RegExp("\\b"+bound+number+"[- ](?:bullet\\s+points?|bullets?)\\b"+suffix,"i"));
  const requested=bullets || sentence;
  const ceiling=!!(requested && (requested[1] || requested[3]));
  const maxSentences=requested ? count(requested[2]) - (/^(under|fewer than)$/i.test(requested[1] || "") ? 1 : 0) : 4;
  // A nominal bound can include "of": "a maximum of forty words".
  // Parse task text only; retain verbatim source spans and selection unchanged.
  const limit = text.match(new RegExp(String.raw`\b(no more than|no longer than|not exceeding|(?:do|must) not exceed|at most|up to|under|fewer than|within|in|maximum(?:\s+of)?|max\.?(?:\s+of)?)\s+(${WORD_COUNT})[- ]words?\b`,"i"));
  const suffixLimit = text.match(new RegExp(String.raw`\b(${WORD_COUNT})[- ]words?\s+(?:or\s+(?:less|fewer)|maximum|max\.?)\b`,"i"));
  const maxWords = limit ? wordCountLimit(limit[2]) - (/^(under|fewer than)$/i.test(limit[1]) ? 1 : 0) : suffixLimit ? wordCountLimit(suffixLimit[1]) : 160;
  // A plain-prose directive can mention bullets specifically to prohibit them.
  const noBullets = /\b(?:without\s+(?:any\s+)?|(?:do|must)\s+not\s+(?:use|include)\s+|not\s+as\s+|no\s+)(?:bullets|bullet\s+points?)\b/i.test(text);
  return { max_sentences:maxSentences,
    max_words:Math.max(0,Math.min(2000,maxWords)), format:format || (!noBullets&&/\bbullet(?:s|\s+points?)?\b/i.test(text)?"bullets":"prose"),
    requested_sentences:requested && !ceiling ? count(requested[2]) : null };
}
function sourceFromQuestion(value) {
  const command=value.match(TASK);
  if (!command) return {source:value.trim(),task:""};
  // A line break inside a recognized command/count is not the source boundary.
  const format=value.slice(command[0].length).match(new RegExp(String.raw`^\s+(?:in|using|as|to|with)\s+(?:(?:exactly|no\s+more\s+than|no\s+longer\s+than|at\s+most|up\s+to|under|fewer\s+than)\s+)?${WORD_COUNT}[\s-]+(?:sentences?|bullets?|bullet\s+points?|words?)\b`, "i"));
  let headerEnd=command[0].length+(format ? format[0].length : 0);
  // A wrapped word-budget continuation is still task syntax. Require a complete
  // bound followed by a task delimiter, so ordinary source prose is not consumed.
  const wordBudget=value.slice(headerEnd).match(new RegExp(String.raw`^\s+(?:with|and(?:\s+with)?)\s+(?:a\s+)?(?:no\s+more\s+than|no\s+longer\s+than|at\s+most|up\s+to|under|fewer\s+than|maximum(?:\s+of)?|max\.?(?:\s+of)?)\s+${WORD_COUNT}[\s-]+words?\b[ \t]*(?=:|\r?\n|$)`, "i"));
  if (wordBudget) headerEnd+=wordBudget[0].length;
  // A negative ceiling may be its own wrapped instruction. Consume only a
  // complete bound immediately after the task, followed by a source delimiter.
  // This keeps "Do not exceed forty words:" out of the supplied source/offsets.
  const negativeBudget=value.slice(headerEnd).match(new RegExp(String.raw`^[ \t]*(?:[,;.]\s*)?(?:\r?\n[ \t]*)?(?:and\s+)?(?:not\s+exceeding|(?:do|must)\s+not\s+exceed)\s+${WORD_COUNT}[\s-]+words?\b[ \t]*(?=:|\r?\n|$)`, "i"));
  if (negativeBudget) headerEnd+=negativeBudget[0].length;
  for (;;) {
    const continuationEnd=formatContinuationEnd(value,headerEnd);
    if (continuationEnd===headerEnd) break;
    headerEnd=continuationEnd;
  }
  const remainder=value.slice(headerEnd);
  const relative=outsideJsonIndex(remainder,0,":\r\n");
  if (relative<0) return {source:"",task:value};
  const split=headerEnd+relative;
  const separator = value.slice(split).match(/^:\s*|^\r?\n\s*/)[0];
  let source=value.slice(split+separator.length).trim();
  // Only strip an explicit passage label after a recognized, delimited task.
  // A plain source beginning with "Source:" is kept verbatim.
  source=source.replace(/^(?:source|text|passage|document|article)(?:\s+text)?\s*:\s*/i,"");
  // Decode a string envelope only when the delimited task explicitly declares
  // JSON-encoded source. Otherwise quotation marks remain publisher content.
  // Decoding restores source bytes before segmentation, budgets and offsets.
  const task=value.slice(0,split);
  if (/\bjson(?:[\s-]+encoded\s+(?:source|text|passage|document|article)|\s+string)\b/i.test(task)) {
    try {
      const decoded=JSON.parse(source);
      if (typeof decoded!=="string") return {source:"",task,error:"invalid_source_encoding"};
      source=decoded.trim();
    } catch {
      return {source:"",task,error:"invalid_source_encoding"};
    }
  }
  // A complete Markdown fence is transport syntax, not publisher prose.
  const fence=source.match(/^(`{3,}|~{3,})(?:text|plaintext)?[ \t]*\r?\n([\s\S]*?)\r?\n\1[ \t]*$/i);
  if (fence) source=fence[2].trim();
  return {source,task};
}
function segments(source) {
  const result=[];
  const paragraphTexts=source.split(/\n\s*\n/);
  // ATX Markdown headings are document structure, not narrative sentences.
  // Segment them independently so their question mark/anchor cannot become a
  // summary sentence or be joined to the first factual sentence after it.
  // Retain original source indexes; no publisher wording is removed or rewritten.
  const parts=[];
  let cursor=0;
  function prose(start,end) {
    for (const part of SEGMENTER.segment(source.slice(start,end))) {
      parts.push({segment:part.segment,index:start+part.index,heading:false});
    }
  }
  const headings=[...source.matchAll(/^[ \t]{0,3}#{1,6}[ \t]+\S[^\r\n]*$/gm)];
  // Single-line underlined headings occur in Markdown and reStructuredText.
  // Include both title and underline in the structural span, not the summary.
  // Require a paragraph boundary and reject list/quote/code prefixes so a rule
  // or a line inside ordinary wrapped prose is not reclassified as a heading.
  for (const heading of source.matchAll(/^[ \t]{0,3}(?![#>`~]|[-+*][ \t]|[0-9]{1,9}[.)][ \t])\S[^\r\n]*\r?\n[ \t]{0,3}(?:={3,}|-{3,})[ \t]*$/gm)) {
    if (heading.index===0 || /\r?\n[ \t]*\r?\n$/.test(source.slice(0,heading.index))) headings.push(heading);
  }
  headings.sort((a,b)=>a.index-b.index);
  for (const heading of headings) {
    prose(cursor,heading.index);
    parts.push({segment:heading[0],index:heading.index,heading:true});
    cursor=heading.index+heading[0].length;
  }
  prose(cursor,source.length);
  let pending=null;
  for (const part of parts) {
    const trimStart=part.segment.length-part.segment.trimStart().length;
    const text=part.segment.trim();
    if (!text) continue;
    const current={start:part.index+trimStart,end:part.index+trimStart+text.length,text,...(part.heading?{heading:true}:{})};
    // Intl.Segmenter also breaks at PDF line wraps. A nonterminal line is not
    // an independent sentence: retain the entire source span until punctuation.
    // Blank paragraphs and standalone report headings remain hard boundaries.
    if (pending && (/\n\s*\n/.test(source.slice(pending.end,current.start)) || REPORT_HEADING.test(text) || part.heading)) {
      result.push(pending);pending=null;
    }
    if (REPORT_HEADING.test(text) || part.heading) {result.push(current);continue;}
    if (pending) {current.start=pending.start; current.text=source.slice(current.start,current.end); pending=null;}
    if (!SENTENCE_END.test(current.text) || ABBREVIATION.test(current.text) || /\b[A-Z]\.$/.test(current.text)) pending=current;
    else result.push(current);
  }
  if (pending) result.push(pending);
  const candidates=result.map((span,index)=>{
    const paragraph=source.slice(0,span.start).split(/\n\s*\n/).length-1;
    return {...span,index,words:words(span.text).length,terms:new Set(terms(span.text)),paragraph,
      bibliography:/^\s*references?(?:\s|[:\d])/i.test(paragraphTexts[paragraph] || "")};
  });
  // Keep a balanced direct quotation intact, including every source sentence it crosses.
  // This also catches a closing-quote sentence that did not begin with a quote mark.
  for (const quote of source.matchAll(/“[^”]+”|"[^"\r\n]+"|「[^」]+」|『[^』]+』/g)) {
    const first=quote.index,last=first+quote[0].length;
    const block=candidates.filter(s=>s.start<last && s.end>first);
    if (!block.length || block.some(s=>s.paragraph!==block[0].paragraph)) continue;
    for (const s of block) s.quote_dependencies=[...(s.quote_dependencies || []),...block.map(t=>t.index).filter(i=>i!==s.index)];
  }
  return candidates;
}
function isProse(span,minimumWords=5,minimumTerms=3) {
  return !span.heading && !span.bibliography && span.words>=minimumWords && span.terms.size>=minimumTerms && SENTENCE_END.test(span.text) &&
    // Wrapped diagram legends can run into their caption. They are figure/table
    // material, not a narrative sentence, even when the caption ends in a period.
    !/(?:^|\n)[ \t]*(?:figure|table)\s+\d+[.:\s-]/i.test(span.text) &&
    !/^(?:references?\s*\d*\.?|story\s+by|image\s+credit|photo\s+credit|credit:|stay up.to.date|to (?:learn|find) more|for (?:more|information)|learn more|read more|download\b)/i.test(span.text) &&
    !/\b\S+@\S+\b/.test(span.text);
}
function similarity(a,b) {
  let common=0;
  for (const t of a.terms) if (b.terms.has(t)) common++;
  return common/Math.max(1,Math.min(a.terms.size,b.terms.size));
}
function depends(span,candidates) {
  const result=[...(span.quote_dependencies || [])];
  // Include the preceding source sentence recursively for unresolved references.
  if ((DEPENDENT.test(span.text) || CONCESSIVE_REFERENCE.test(span.text) || /\b(?:used|uses|use)\s+it\b/i.test(span.text)) && span.index>0) result.push(span.index-1);
  const next=candidates[span.index+1];
  // A hypothesis followed by its rebuttal must not be extracted without the rebuttal.
  if (next && next.paragraph===span.paragraph && /^(?:However|But|Nevertheless|Instead|Yet)\b/i.test(next.text)) result.push(next.index);
  if (/^[“"]/.test(span.text) && !/\b(?:said|says|according to|wrote|writes|reported)\b/i.test(span.text)) {
    const attributed=candidates.filter(s=>s.paragraph===span.paragraph && /\b(?:said|says|wrote|writes)\b/i.test(s.text));
    if (!attributed.length) return null; // Do not turn an unattributed quotation into a factual assertion.
    const closest=attributed.reduce((a,b)=>Math.abs(a.index-span.index)<=Math.abs(b.index-span.index)?a:b);
    const first=Math.min(closest.index,span.index),last=Math.max(closest.index,span.index);
    for (let i=first;i<=last;i++) if (i!==span.index) result.push(i);
  }
  return result;
}
export function extractSummary(source,options=instructions(""),focus=new Set()) {
  const candidates=segments(source),frequency=new Map();
  for (const t of terms(source)) frequency.set(t,(frequency.get(t)||0)+1);
  const selected=new Set(),covered=new Set(),paragraphs=new Set();
  const conflicts=[];
  const qualificationIndexes=new Set();
  // Source-internal cross-check: retain qualified analysis, not a stronger overlapping claim.
  // A report's explicitly labelled executive summary/abstract is publisher
  // salience evidence. Prefer that section over later methods, maps and captions.
  // Only a leading summary label plus a standalone Introduction closes the scope.
  const hasAbstract=/^\s*(?:abstract|executive summary)\s*\n/i.test(source);
  const introduction=hasAbstract ? source.match(/(?:^|\n)[ \t]*introduction[ \t]*(?:\r?\n|$)/i) : null;
  const abstractEnd=introduction ? introduction.index : null;
  const eligible=new Set(candidates.filter(s=>isProse(s) && (abstractEnd===null || s.start<abstractEnd)).map(s=>s.index));
  // The salience threshold is not a validity rule. A complete short passage
  // can contain fewer than five words or three non-stopword terms. If normal
  // selection has no candidates, admit concise sentences under the same source
  // structure, attribution, dependency and budget checks. Leave normal passage
  // rankings unchanged; never fill an empty summary with generated text.
  if (!eligible.size) {
    for (const s of candidates) {
      if (isProse(s,3,1) && (abstractEnd===null || s.start<abstractEnd)) eligible.add(s.index);
    }
  }
  // A valid short sentence can be the antecedent/attribution of a longer one.
  // Salience eligibility must not make that dependency impossible to retain.
  // Admit only dependency-reachable short prose, recursively; the same scope,
  // structural exclusions, attribution, qualification and budget rules apply.
  // Other short sentences keep the existing standalone selection policy.
  const dependencyQueue=[...eligible];
  for (let cursor=0;cursor<dependencyQueue.length;cursor++) {
    for (const index of depends(candidates[dependencyQueue[cursor]],candidates) || []) {
      if (eligible.has(index)) continue;
      const s=candidates[index];
      if (s && isProse(s,3,1) && (abstractEnd===null || s.start<abstractEnd)) {
        eligible.add(index);dependencyQueue.push(index);
      }
    }
  }
  for (const strong of candidates.filter(s=>eligible.has(s.index) && STRONG.test(s.text))) {
    // Compare the assertion's object, rather than unrelated material elsewhere in the sentence.
    const asserted=strong.text.split(STRONG)[1]?.split(/[,;.!?]/)[0] || "";
    const object={terms:new Set(terms(asserted))};
    const caveats=candidates.filter(s=>s.index!==strong.index && eligible.has(s.index) && QUALIFIED.test(s.text) &&
      (similarity(strong,s)>=0.35 || (object.terms.size>=2 && similarity(object,s)>=0.5)));
    if (caveats.length) {
      eligible.delete(strong.index);
      for (const s of caveats) qualificationIndexes.add(s.index);
      conflicts.push({statement:{text:strong.text,start:strong.start,end:strong.end},
        qualification_spans:caveats.map(s=>({text:s.text,start:s.start,end:s.end})),
        scope:"lexical source-internal qualification check; not a factual contradiction verdict"});
    }
  }
  function closure(index,visiting=new Set()) {
    if (selected.has(index)) return [];
    if (!eligible.has(index) || visiting.has(index)) return null;
    const span=candidates[index],dependencies=depends(span,candidates);
    if (dependencies===null) return null;
    visiting.add(index);
    const group=new Set([index]);
    for (const dependency of dependencies) {
      // Quote-attribution blocks can point to each other; retaining the entire block resolves the cycle.
      if (visiting.has(dependency)) {group.add(dependency);continue;}
      const block=closure(dependency,new Set(visiting));
      if (block===null) return null;
      for (const i of block) group.add(i);
    }
    return [...group].filter(i=>!selected.has(i)).sort((a,b)=>a-b);
  }
  let usedWords=0;
  const anchor=new Set();
  while (selected.size<options.max_sentences) {
    let best=null,bestScore=-Infinity,bestFocus=-Infinity;
    for (const span of candidates) {
      if (selected.has(span.index)) continue;
      const group=closure(span.index);
      if (!group || !group.length || selected.size+group.length>options.max_sentences) continue;
      const cost=group.reduce((n,i)=>n+candidates[i].words,0);
      if (usedWords+cost>options.max_words) continue;
      let score=0;
      for (const i of group) {
        const s=candidates[i];
        let salience=0;
        for (const t of s.terms) salience+=(1+Math.log(frequency.get(t)||1))*(covered.has(t)?0.15:1);
        const redundancy=[...selected].reduce((n,j)=>Math.max(n,similarity(s,candidates[j])),0);
        score+=salience/Math.sqrt(Math.max(s.words,1)) + 3/(1+s.index) + (paragraphs.has(s.paragraph)?0:0.6) - 3*redundancy + (qualificationIndexes.has(i)?2:0);
      }
      score/=group.length;
      // Among feasible, dependency-closed blocks, requested lexical coverage
      // precedes generic salience. With no explicit focus this is exactly the
      // existing ordering; unmatched topics do not trigger generated filler.
      const matched=new Set();
      for (const i of group) for (const t of candidates[i].terms) if (focus.has(t)) matched.add(t);
      const relevance=matched.size/group.length;
      if (relevance>bestFocus || (relevance===bestFocus && score>bestScore)) {
        best=group;bestScore=score;bestFocus=relevance;
      }
    }
    if (!best) break;
    if (!selected.size) for (const i of best) anchor.add(i);
    for (const i of best) {
      selected.add(i);usedWords+=candidates[i].words;
      for (const t of candidates[i].terms) covered.add(t);
      paragraphs.add(candidates[i].paragraph);
    }
  }
  // Greedy salience can spend the budget before an otherwise feasible exact count.
  // Retry with dependency-closed runs and the same initial salience weights.
  // Retain the first, highest-salience block: do not trade the main point for count.
  if (options.requested_sentences && selected.size!==options.requested_sentences) {
    const importance=candidates.map(s=>{
      let salience=0;
      for (const t of s.terms) salience+=1+Math.log(frequency.get(t)||1);
      return salience/Math.sqrt(Math.max(s.words,1))+3/(1+s.index)+0.6+(qualificationIndexes.has(s.index)?2:0);
    });
    const repaired=exactCountSelection(candidates,eligible,candidates.map(s=>depends(s,candidates)),importance,
      options.requested_sentences,options.max_words,anchor);
    if (repaired) {
      selected.clear();
      for (const i of repaired) selected.add(i);
    }
  }
  // If a cap cannot hold any supported whole sentence, return a meaningful supported block and declare it unmet.
  if (!selected.size) {
    const blocks=[...eligible].map(i=>closure(i)).filter(b=>b && b.length);
    blocks.sort((a,b)=>a.reduce((n,i)=>n+candidates[i].words,0)-b.reduce((n,i)=>n+candidates[i].words,0));
    for (const i of blocks[0] || []) selected.add(i);
  }
  const spans=[...selected].sort((a,b)=>a-b).map(i=>({text:candidates[i].text,start:candidates[i].start,end:candidates[i].end}));
  const sentences=spans.map(s=>s.text);
  const summary=options.format==="json-array" ? JSON.stringify(sentences) :
    options.format==="json-object" ? JSON.stringify({summary:sentences.join(" ")}) :
    sentences.map(text=>options.format==="bullets"?"- "+text:text).join(options.format==="bullets"?"\n":" ");
  const wordCount=spans.reduce((n,s)=>n+words(s.text).length,0);
  return {intent:"TEXT_SUMMARIZATION",summary,input_chars:source.length,method:"source-extractive-audit-v3",
    source:"supplied source passage",attribution:"Selected sentences copied verbatim from the supplied passage; no language-model generation.",
    source_fidelity:spans.length && spans.every(s=>source.slice(s.start,s.end)===s.text)?1:0,
    source_fidelity_scope:"verbatim source matching, not independent verification or a salience confidence",
    selected_sentences:spans,sentence_count:spans.length,word_count:wordCount,constraints:options,
    constraints_met:!!spans.length && wordCount<=options.max_words && spans.length<=options.max_sentences && (!options.requested_sentences || spans.length===options.requested_sentences),
    source_qualifications:conflicts,offset_unit:"utf16-code-unit",as_of:new Date().toISOString()};
}
export function summarizeRequest(params) {
  const explicit=["text","input","content","document","passage","body"].map(k=>params.get(k)).find(v=>v && v.trim());
  const question=["question","query","q","message","prompt"].map(k=>params.get(k)).find(v=>v && v.trim()) || "";
  const parsedQuestion=sourceFromQuestion(question);
  // With a separate task-only command, the explicit source is literal. An
  // imperative and a colon inside that source are not another task envelope.
  const separateTask=explicit && parsedQuestion.task && !parsedQuestion.source && !parsedQuestion.error;
  const parsed=separateTask ? {source:explicit.trim(),task:""} : explicit ? sourceFromQuestion(explicit) : parsedQuestion;
  const source=parsed.source;
  // Explicit passage takes precedence; optional question contributes task instructions only.
  const task=parsed.task+(explicit?"\n"+(parsedQuestion.task || question):"");
  if (parsed.error) return {status:400,body:{error:parsed.error,summary:"The declared JSON-encoded passage must be one valid JSON string containing source prose."}};
  if (!source) return {status:400,body:{error:"source_required",summary:"Supply the source passage as text, or a question with a clearly delimited source passage."}};
  if (source.length>8000) return {status:413,body:{error:"source_too_long",summary:"The source passage exceeds the registered 8000-character limit.",input_chars:source.length}};
  if (/^https?:\/\/\S+$/i.test(source)) return {status:400,body:{error:"source_required",summary:"Supply the article text. This endpoint does not fetch URLs."}};
  const body=extractSummary(source,instructions(task),focusTerms(task));
  return {status:body.selected_sentences.length?200:422,body:body.selected_sentences.length?body:{...body,error:"no_supported_sentence"}};
}
