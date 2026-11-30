// Decode only the input bytes already returned by the selected RPC record.
// A four-byte prefix is not proof of a function name or executed behavior.
const ADDRESS=/^0x[0-9a-f]{40}$/i;
const BYTES=/^0x(?:[0-9a-f]{2})*$/i;
export function calldataFields(body) {
  if (body.found!==true) return body;
  const input=typeof body.input==='string' && BYTES.test(body.input) ? body.input : null;
  const creation=body.to===null && body.to_field_state!=='missing';
  const recipient=ADDRESS.test(body.to || '');
  const bytes=input===null ? null : (input.length-2)/2;
  const kind=input===null || (!creation && !recipient) ? 'unknown'
    : creation ? 'initialization_code' : bytes===0 ? 'empty' : 'recipient_input';
  const selector=recipient && input!==null && bytes>=4 ? input.slice(0,10).toLowerCase() : null;
  return {...body,method_selector:selector,calldata_bytes:bytes,calldata_kind:kind,
    method_selector_semantics:'First four submitted input bytes for a transaction with an observed recipient; not a verified function name, contract identity or execution result. Null for initialization code, fewer than four bytes or unavailable input/recipient.',
    calldata_semantics:'Exact transaction input bytes. A null recipient requests contract creation, whose input is initialization code; nonempty recipient input does not establish that the recipient has code.'};
}
function question(request) {
  const p=new URL(request.url).searchParams;
  return ['query','question','q','prompt'].map(k=>p.get(k) || '').join(' ');
}
export function calldataOnly(request) {
  return !/\b(?:sender|recipient|who|whom|values?|amounts?|fees?|cost|gas|timestamps?|dates?|nonce|approvals?|allowances?|transfers?|confirmations?|finality|finalized|finalised)\b/i.test(question(request));
}
export function calldataSummary(body,request) {
  const text=question(request);
  if(body.found!==true || !/\b(?:calldata|input|selector|method_selector|calldata_bytes|calldata_kind|initialization\s+code)\b/i.test(text))return null;
  if(body.calldata_bytes===null)return 'Submitted input bytes are unavailable; no byte count or method selector is inferred.';
  const prefix=`Submitted input: ${body.calldata_bytes} bytes.`;
  let detail;
  if(body.calldata_kind==='initialization_code')detail='Contract creation was requested: input is initialization code, not a called method; method selector is not applicable.';
  else if(body.calldata_kind==='unknown')detail='Recipient is unavailable; input kind and method selector are unverified.';
  else if(body.calldata_bytes===0)detail='Empty input; there is no four-byte method selector.';
  else if(body.method_selector)detail=`Four-byte input prefix: ${body.method_selector}. This is not a verified function name or proof that recipient code executed.`;
  else detail='Input has fewer than four bytes; there is no complete method selector.';
  if(/\b(?:exact|raw|full|complete)\s+(?:submitted\s+)?(?:input|calldata)\b/i.test(text))detail+=` Exact input: ${body.input}.`;
  return prefix+' '+detail;
}
