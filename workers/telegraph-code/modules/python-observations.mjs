// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Copyright (c) 2026 zkasuran. Owner-authorized implementation; see LICENSE.
// Published diagnostic strings/CWE assignments: Bandit 1.8.6, Apache-2.0.
// This is a bounded lexical checker, not Bandit, Python execution or taint analysis.
// 2026-11-06 g18: select one explicit Python fence within instructions, with
// exact source-span coverage; ambiguous/multiple/foreign fences are refused.
// 2026-11-06 g19: four additional source-authored crypto/randomness warnings;
// original lexical scoping safeguards retained. This is not Bandit execution.
// 2026-11-07 g25: B501 HTTPX calls from the same published rule; preserve its
// literal library-specific diagnostic and cite HTTPX's SSL configuration docs.
// 2026-11-08 g28: bounded hashlib B324 calls from Bandit 1.8.6; only absent
// or literal True usedforsecurity, no unpacked kwargs or dynamic hash names.
// 2026-11-08 g30: resolve ssl imports for the source-published B323 API-use warning.
// 2026-11-08 g31: resolve marshal imports for published B302 load/loads cautions.
// 2026-11-10 g40: resolve the unchanged B301 wrapper list and library guidance.
// 2026-11-10 g41: B602 fixed literal shell truth values, matching published
// Python semantics; no dynamic expression evaluation or runtime-risk inference.
// 2026-11-10 g42: bounded B605 observations for current shell-launch APIs.
// Published diagnostic/levels, never a confirmed injection or execution claim.
// 2026-11-14 g58: imported XML API cautions retain publisher diagnostics;
// actual risk depends on input trust, parser/Expat version and configuration.
import {PUBLISHED_RULES,publishedRuleFor} from './python-blacklist.mjs';
const BASE = 'https://github.com/PyCQA/bandit/blob/1.8.6/bandit/';
const RULES = {
  B506: {id:'CWE-20',severity:'MEDIUM',title:'Use of unsafe yaml load. Allows instantiation of arbitrary objects. Consider yaml.safe_load().',
    source:BASE+'plugins/yaml_load.py',guidance:'https://pyyaml.org/wiki/PyYAMLDocumentation#LoadingYAML'},
  B301: {id:'CWE-502',severity:'MEDIUM',title:'Pickle and modules that wrap it can be unsafe when used to deserialize untrusted data, possible security issue.',
    source:BASE+'blacklists/calls.py',guidance:'https://docs.python.org/3/library/pickle.html'},
  B306: {id:'CWE-377',severity:'MEDIUM',title:'Use of insecure and deprecated function (mktemp).',
    source:BASE+'blacklists/calls.py',guidance:'https://docs.python.org/3/library/tempfile.html#tempfile.mktemp'},
  B307: {id:'CWE-78',severity:'MEDIUM',title:'Use of possibly insecure function - consider using safer ast.literal_eval.',
    source:BASE+'blacklists/calls.py',guidance:'https://docs.python.org/3/library/functions.html#eval'},
  B102: {id:'CWE-78',severity:'MEDIUM',title:'Use of exec detected.',
    source:BASE+'plugins/exec.py',guidance:'https://docs.python.org/3/library/functions.html#exec'},
  B501: {id:'CWE-295',severity:'HIGH',title:'Call to requests with verify=False disabling SSL certificate checks, security issue.',
    source:BASE+'plugins/crypto_request_no_cert_validation.py',guidance:'https://requests.readthedocs.io/en/latest/user/advanced/#ssl-cert-verification'},
  B602: {id:'CWE-78',severity:'HIGH',title:'subprocess call with shell=True identified, security issue.',
    source:BASE+'plugins/injection_shell.py',guidance:'https://docs.python.org/3/library/subprocess.html#security-considerations'},
  B605: {id:'CWE-78',severity:'HIGH',title:'Starting a process with a shell, possible injection detected, security issue.',
    source:BASE+'plugins/injection_shell.py',guidance:'https://docs.python.org/3/library/os.html#os.system'},
  B324: {id:'CWE-327',severity:'HIGH',title:'Use of weak {algorithm} hash for security. Consider usedforsecurity=False',
    source:BASE+'plugins/hashlib_insecure_functions.py',guidance:'https://docs.python.org/3/library/hashlib.html'}
};
Object.assign(RULES,PUBLISHED_RULES);
// 2026-11-14 g59: resolve exact publisher-listed web/transport imports only.
const ROOTS=new Set(['yaml','pickle','dill','shelve','jsonpickle','pandas','tempfile','subprocess','os','requests','httpx','builtins','Crypto','Cryptodome','cryptography','random','hashlib','ssl','marshal','xml','django','ftplib','telnetlib']);
// Current-runtime subset of Bandit 1.8.6 gen_config('shell_injection').shell.
// Removed os.popen2/3/4, commands and popen2 APIs remain outside this scope.
const SHELL_APIS=new Set(['os.system','os.popen','subprocess.getoutput','subprocess.getstatusoutput']);
const LOW_START_SHELL='Starting a process with a shell: Seems safe, but may be changed in the future, consider rewriting without shell';
const B301_GUIDANCE={dill:'https://dill.readthedocs.io/en/latest/',
  shelve:'https://docs.python.org/3/library/shelve.html',
  jsonpickle:'https://jsonpickle.readthedocs.io/en/latest/',
  pandas:'https://pandas.pydata.org/docs/reference/api/pandas.read_pickle.html'};
const LOW_SHELL='subprocess call with shell=True seems safe, but may be changed in the future, consider rewriting without shell';

function inputSource(text) {
  if(/```|~~~/.test(text)) {
    // Only one unindented, explicitly tagged Python block is supported.
    // Surrounding instructions are outside this partial scan and disclosed.
    const fences=[...text.matchAll(/^[ \t]*(?:`{3,}|~{3,})[^\r\n]*(?:\r?\n|$)/gm)];
    if(fences.length!==2)return null;
    const [open,close]=fences;
    if(!/^```(?:python|py)[ \t]*\r?\n$/i.test(open[0])||!/^```[ \t]*(?:\r?\n|$)$/.test(close[0]))return null;
    const start=open.index+open[0].length;
    const source=text.slice(start,close.index).replace(/\r?\n$/,'');
    if(!source||/```|~~~/.test(source)||/```|~~~/.test(text.slice(0,open.index)+text.slice(close.index+close[0].length)))return null;
    return {source,offset:start,kind:'single-explicit-python-fence'};
  }
  if(/```|^diff --git |^@@ /m.test(text)) return null;
  // An untagged isolated eval/exec expression does not establish its language.
  if(!/^(?:import [A-Za-z_]|from [A-Za-z_][\w.]* import |(?:async )?def [A-Za-z_]|class [A-Za-z_])/m.test(text))return null;
  return {source:text,offset:0,kind:'whole-python-source'};
}

function tokenize(text) {
  const tokens=[];let at=0,line=1,column=0;
  while(at<text.length){
    const start=at,ch=text[at],col=column,ln=line;
    if(ch==='\n'){tokens.push({text:'\n',kind:'newline',start,end:++at,line,column});line++;column=0;continue;}
    if(/\s/.test(ch)){at++;column++;continue;}
    if(ch==='#'){while(at<text.length&&text[at]!=='\n'){at++;column++;}continue;}
    const prefix=/^(?:[rRuUbBfF]{1,2})(?=['"])/.exec(text.slice(at));
    if(ch==='"'||ch==="'"||prefix){
      if(prefix){at+=prefix[0].length;column+=prefix[0].length;}
      const quote=text[at],delim=text.slice(at,at+3)===quote.repeat(3)?quote.repeat(3):quote;
      at+=delim.length;column+=delim.length;let closed=false;
      while(at<text.length){
        if(text.slice(at,at+delim.length)===delim){at+=delim.length;column+=delim.length;closed=true;break;}
        if(text[at]==='\n'){if(delim.length===1)return null;line++;column=0;at++;continue;}
        if(text[at]==='\\'){if(text[at+1]==='\n'){line++;column=0;}else column+=2;at+=2;}else{at++;column++;}
      }
      if(!closed)return null;
      tokens.push({text:text.slice(start,at),kind:'string',start,end:at,line:ln,column:col});continue;
    }
    const word=/^[A-Za-z_][A-Za-z_0-9]*/.exec(text.slice(at));
    if(word){at+=word[0].length;column+=word[0].length;tokens.push({text:word[0],kind:'name',start,end:at,line:ln,column:col});}
    else{tokens.push({text:ch,kind:'symbol',start,end:++at,line:ln,column:col});column++;}
  }
  return tokens;
}
function qualified(tokens){
  if(!tokens.length||tokens[0].kind!=='name')return null;
  let name=tokens[0].text;
  for(let i=1;i<tokens.length;i+=2){if(tokens[i]?.text!=='.'||tokens[i+1]?.kind!=='name')return null;name+='.'+tokens[i+1].text;}
  return name;
}
function argumentsOf(tokens,start,end){
  const args=[];let first=start,depth=0;
  for(let i=start;i<end;i++){
    if(tokens[i].kind==='string')continue;
    if('([{'.includes(tokens[i].text))depth++;
    else if(')]}'.includes(tokens[i].text))depth--;
    else if(tokens[i].text===','&&!depth){args.push(tokens.slice(first,i));first=i+1;}
  }
  if(first<end)args.push(tokens.slice(first,end));
  return args.map(a=>a.filter(t=>t.kind!=='newline'));
}
function named(args,key){
  const found=args.filter(a=>a[0]?.text===key&&a[1]?.text==='=');
  return found.length===1?found[0].slice(2):[];
}
function literalShellTruth(tokens,depth=0){
  // Source: Bandit 1.8.6 injection_shell.has_shell and Python truth-value docs.
  // Return null for syntax whose fixed truth value this bounded parser cannot
  // establish. In particular, a spelling such as 'False' is a nonempty string.
  if(!tokens.length||depth>8)return null;
  if(tokens.length===1&&tokens[0].kind==='name'){
    if(tokens[0].text==='True')return true;
    if(['False','None'].includes(tokens[0].text))return false;
    return null;
  }
  if(tokens.every(t=>t.kind==='string')){
    let nonempty=false;
    for(const t of tokens){
      // No f-strings, triple quotes or escapes: these remain unsupported.
      const m=/^(?:[rRuUbB])?(['"])([^\\\r\n]*)\1$/.exec(t.text);
      if(!m||m[2].includes(m[1]))return null;
      nonempty ||= m[2].length>0;
    }
    return nonempty;
  }
  if(tokens.every(t=>t.kind==='symbol')){
    const number=tokens.map(t=>t.text).join('');
    if(/^[+-]?(?:0|[1-9][0-9]*)$/.test(number))return !/^[+-]?0$/.test(number);
  }
  const open=tokens[0].text,close=tokens.at(-1).text;
  if(!((open==='['&&close===']')||(open==='{'&&close==='}')))return null;
  const elements=argumentsOf(tokens,1,tokens.length-1);
  if(!elements.length)return false;
  for(const element of elements){
    if(open==='['){
      if(literalShellTruth(element,depth+1)===null)return null;
    }else{
      let nesting=0,colon=-1;
      for(let i=0;i<element.length;i++){
        const t=element[i];if(t.kind==='string')continue;
        if('([{'.includes(t.text))nesting++;
        else if(')]}'.includes(t.text))nesting--;
        else if(t.text===':'&&!nesting){if(colon!==-1)return null;colon=i;}
      }
      // Only literal dictionary entries: set/comprehension/unpacking semantics
      // are deliberately excluded even when a value might be truthy at runtime.
      if(colon<0||literalShellTruth(element.slice(0,colon),depth+1)===null||
          literalShellTruth(element.slice(colon+1),depth+1)===null)return null;
    }
  }
  return true; // A successfully evaluated nonempty literal container is truthy.
}
function weakHashAlgorithm(name,args){
  // Python >=3.9 adds usedforsecurity. An explicit False or unknown expression
  // does not establish this rule's condition; **kwargs may override the default.
  if(args.some(a=>a[0]?.text==='*'))return null;
  const flags=args.filter(a=>a[0]?.text==='usedforsecurity'&&a[1]?.text==='=');
  if(flags.length>1||flags.length===1&&!(flags[0].length===3&&flags[0][2].kind==='name'&&flags[0][2].text==='True'))return null;
  const weak=new Set(['md4','md5','sha','sha1']);
  const func=name.slice('hashlib.'.length);
  if(weak.has(func))return func.toUpperCase();
  if(func!=='new')return null;
  const names=args.filter(a=>a[0]?.text==='name'&&a[1]?.text==='=');
  const positional=args.filter(a=>!(a[0]?.kind==='name'&&a[1]?.text==='='));
  if(names.length>1||names.length&&positional.length)return null;
  const value=names.length?names[0].slice(2):positional[0]||[];
  // Simple literal names only: no byte strings, escapes, concatenation, f-strings
  // or computed expressions. Refusing uncertain syntax is not a safety verdict.
  const literal=value.length===1&&value[0].kind==='string'&&/^(?:[uUrR])?(['"])([A-Za-z0-9_-]+)\1$/.exec(value[0].text);
  const algorithm=literal&&literal[2];
  return algorithm&&weak.has(algorithm.toLowerCase())?algorithm.toUpperCase():null;
}
function resolve(name,imports){
  if(!name)return null;const [root,...rest]=name.split('.');
  return imports.has(root)?[imports.get(root),...rest].join('.'):null;
}
function importNames(t,imports){
  if(t[0]?.text==='import'){
    for(const arg of argumentsOf(t,1,t.length)){
      const as=arg.findIndex(x=>x.text==='as'),name=qualified(as<0?arg:arg.slice(0,as));
      if(!name)return false;
      const alias=as<0?name.split('.')[0]:arg[as+1]?.text;
      if(!alias||as>=0&&arg.length!==as+2)return false;
      if(ROOTS.has(name.split('.')[0]))imports.set(alias,as<0?name.split('.')[0]:name);else imports.delete(alias);
    }
    return true;
  }
  const marker=t.findIndex(x=>x.text==='import'),module=qualified(t.slice(1,marker));
  if(marker<0||!module||t.some(x=>x.text==='*'))return false;
  for(const arg of argumentsOf(t,marker+1,t.length)){
    if(arg[0]?.kind!=='name'||![1,3].includes(arg.length)||arg.length===3&&arg[1].text!=='as')return false;
    const alias=arg.length===1?arg[0].text:arg[2].text;
    if(ROOTS.has(module.split('.')[0]))imports.set(alias,module+'.'+arg[0].text);else imports.delete(alias);
  }
  return true;
}

export function scanPython(text){
  const input=inputSource(text);if(!input)return null;
  const tokens=tokenize(input.source);if(!tokens)return null;
  const stack=[],closing=new Map();
  for(let i=0;i<tokens.length;i++){
    const t=tokens[i];if(t.kind!=='symbol')continue;
    if('([{'.includes(t.text))stack.push(i);
    else if(')]}'.includes(t.text)){
      const first=stack.pop();if(first===undefined||'([{'.indexOf(tokens[first].text)!==')]}'.indexOf(t.text))return null;
      closing.set(first,i);
    }
  }
  if(stack.length)return null;
  const imports=new Map([['eval','builtins.eval'],['exec','builtins.exec']]),issues=[];
  let at=0;
  while(at<tokens.length){
    if(tokens[at].kind==='newline'){at++;continue;}
    const first=at;let end=at,depth=0;
    while(end<tokens.length){
      const t=tokens[end];
      if(t.kind==='symbol'&&'([{'.includes(t.text))depth++;
      else if(t.kind==='symbol'&&')]}'.includes(t.text))depth--;
      if(!depth&&(t.kind==='newline'||t.text===';'))break;
      end++;
    }
    at=end+1;
    // Only column-zero module statements are in scope. Nested function/class,
    // conditional and loop bodies are deliberately not analyzed.
    if(tokens[first].column!==0)continue;
    const statement=tokens.slice(first,end).filter(t=>t.kind!=='newline');
    if(['import','from'].includes(statement[0]?.text)){
      if(!importNames(statement,imports))return null;continue;
    }
    if(['def','class','async','for','with','try','if','while','match'].includes(statement[0]?.text)){
      if(['def','class'].includes(statement[0].text))imports.delete(statement[1]?.text);
      // Compound statements and one-line suites are not scanned.
      continue;
    }
    // Binding/monkeypatch/destructuring semantics exceed this checker. Stop
    // the source-backed route instead of silently retaining stale identities.
    const eq=statement.findIndex(t=>t.text==='=');
    if(eq>=0&&!statement.slice(0,eq).some(t=>t.text==='(')){
      const lhs=statement.slice(0,eq);
      if(lhs.length!==1||lhs[0].kind!=='name')return null;
      imports.delete(lhs[0].text);
    }
    if(statement[0]?.text==='del'||statement.some(t=>['global','nonlocal',':='].includes(t.text)))return null;
    for(let i=first;i<end;i++){
      if(tokens[i].text!=='('||tokens[i].kind!=='symbol'||tokens[i-1]?.kind!=='name')continue;
      let callStart=i-1;
      while(callStart>=first+2&&tokens[callStart-1].text==='.'&&tokens[callStart-2].kind==='name')callStart-=2;
      const call=qualified(tokens.slice(callStart,i)),name=resolve(call,imports),stop=closing.get(i);
      if(!name||stop===undefined)continue;
       const args=argumentsOf(tokens,i+1,stop);let rule=publishedRuleFor(name),title=null,severity=null,guidance=null;
       if(rule)title=RULES[rule].title.replaceAll('{name}',name);
       else if(name==='builtins.eval'&&args.length)rule='B307';
       else if(name==='builtins.exec'&&args.length)rule='B102';
       else if(name==='tempfile.mktemp')rule='B306';
       else if(SHELL_APIS.has(name)&&args.length&&args[0].length&&
           args[0][0].text!=='*'&&!(args[0][0].kind==='name'&&args[0][1]?.text==='=')){
         rule='B605';
         // Match the published ast.Str severity branch, excluding bytes/f-strings.
         if(args[0].every(t=>t.kind==='string'&&!/^[rRuUbBfF]*[bBfF]/.test(t.text))){
           severity='LOW';title=LOW_START_SHELL;
         }
         guidance=name==='os.popen'?'https://docs.python.org/3/library/os.html#os.popen':
           name.startsWith('subprocess.')?'https://docs.python.org/3/library/subprocess.html#subprocess.'+name.split('.')[1]:RULES.B605.guidance;
       }
       else if(name.startsWith('hashlib.')){
         const algorithm=weakHashAlgorithm(name,args);
         if(algorithm){rule='B324';title=RULES.B324.title.replace('{algorithm}',algorithm);}
       }else if(name==='yaml.load'){
        const explicit=named(args,'Loader'),loader=resolve(qualified(explicit.length?explicit:args[1]||[]),imports);
        if(['yaml.Loader','yaml.UnsafeLoader','yaml.CLoader','yaml.CUnsafeLoader'].includes(loader))rule='B506';
       }else if(/^requests\.(?:get|options|head|post|put|patch|delete)$/.test(name)){
         const verify=named(args,'verify');if(verify.length===1&&verify[0].text==='False'&&verify[0].kind==='name')rule='B501';
       }else if(/^httpx\.(?:get|options|head|post|put|patch|delete|request|stream|Client|AsyncClient)$/.test(name)){
         const verify=named(args,'verify');
         if(verify.length===1&&verify[0].text==='False'&&verify[0].kind==='name'){
           rule='B501';title=RULES.B501.title.replace('requests','httpx');
           guidance='https://www.python-httpx.org/advanced/ssl/';
         }
      }else if(/^subprocess\.(?:Popen|call|check_call|check_output|run)$/.test(name)){
        const shell=named(args,'shell');
         if(literalShellTruth(shell)===true&&args.length){
          rule='B602';const command=named(args,'args');const value=command.length?command:args[0];
          if(value.length&&value.every(t=>t.kind==='string'&&!/^[rRuUbBfF]*[fF]/.test(t.text))){severity='LOW';title=LOW_SHELL;}
        }
      }
       if(!rule)continue;
       if(rule==='B301')guidance=B301_GUIDANCE[name.split('.')[0]]||RULES.B301.guidance;
       const {calls,...data}=RULES[rule],start=tokens[callStart].start+input.offset,finish=tokens[stop].end+input.offset;
       issues.push({...data,rule_id:rule,title:title||data.title,severity:severity||data.severity,guidance:guidance||data.guidance,
            ...(PUBLISHED_RULES[rule]||rule==='B324'||rule==='B602'||rule==='B605'?{diagnostic_scope:'Bandit 1.8.6 API-use caution; severity is the published rule level, not assessed application risk. Maintainer documentation can describe legacy or conditional suitability; installed version, runtime call validity and context-specific risk are not established.'}:{}),
         ...(['B313','B314','B315','B316','B318','B319'].includes(rule)?{
           diagnostic_scope:'Bandit 1.8.6 conditional API-use caution for untrusted XML; published MEDIUM rule level is not assessed application risk. CPython documents parser/Expat-version-specific protections. Input trust, installed versions, external-entity configuration, defuse_stdlib use, reachability and exploitability are not established; benign literal fixtures do not demonstrate an attack.',
            second_source:'https://docs.python.org/3/library/xml.html#xml-security'}:{}),
          ...(rule==='B308'?{
            diagnostic_scope:'Bandit 1.8.6 conditional API-use caution, not a demonstrated XSS vulnerability. Trusted literal calls need not be exploitable; argument provenance, escaping, rendering context and application risk are not assessed.',
            second_source:RULES.B308.guidance}:{}),
          ...(rule==='B312'?{
            diagnostic_scope:'Bandit 1.8.6 API-use caution; HIGH is the published rule level, not assessed application risk. CPython deprecated telnetlib in 3.11 and scheduled removal in 3.13. Installed runtime, call validity, connection establishment and exposure are not assessed.',
            second_source:RULES.B312.guidance}:{}),
          ...(rule==='B321'?{
            diagnostic_scope:'Bandit 1.8.6 FTP API-use caution; HIGH is the published rule level, not assessed application risk. Only ftplib.FTP constructor syntax is matched, not FTP_TLS or instance methods. Runtime call validity, transport configuration and exposure are not assessed.',
            second_source:RULES.B321.guidance}:{}),
         category:'potential-python-api-weakness',evidence:call+'(...)',evidence_utf16:{start,end:finish},
        input_line:text.slice(0,start).split('\n').length,input_end_line:text.slice(0,finish).split('\n').length,
        data_licence:'Apache-2.0',certainty:'Observed imported or builtin API call syntax; trust, reachability and exploitability not established',
        cvss_score:null,cvss_vector:null});
    }
  }
  return issues.sort((a,b)=>({HIGH:0,MEDIUM:1,LOW:2}[a.severity]-{HIGH:0,MEDIUM:1,LOW:2}[b.severity])||a.evidence_utf16.start-b.evidence_utf16.start);
}

export async function reviewPythonObservations(text){
  const issues=scanPython(text);if(!issues?.length)return null;
  const input=inputSource(text);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return {intent:'SECURITY_REVIEW_GENERAL',status:'partial',model:null,verdict:'Needs changes',
    vulnerability_count:issues.length,observed_weakness_count:issues.length,issues,
    summary:`Bounded Python API scan${input.kind==='single-explicit-python-fence'?' of the single explicitly tagged code block':''} found ${issues.length} potential call-site weaknesses (${[...new Set(issues.map(i=>i.rule_id+' / '+i.id))].join(', ')}); the highest-severity observation is ${issues[0].evidence} (${issues[0].severity}, ${issues[0].id}). Untrusted input, reachability, exploitability and overall system safety were not established.`,
    headline:issues[0].title,confidence:null,as_of:new Date().toISOString(),
    coverage:{kind:'bounded-module-level-python-api-calls',complete_security_review:false,
      source_selection:input.kind,source_span_utf16:{start:input.offset,end:input.offset+input.source.length},
      outside_source_characters_utf16:text.length-input.source.length,
      count_scope:'Observed potential call-site weaknesses, not verified exploitable vulnerabilities',
        rules:Object.keys(RULES),unsupported:['nested scopes','taint/control-flow analysis','dynamic imports','runtime behavior','non-Python languages','installed dependencies','B324 crypt module and dynamic hashlib arguments','B602 dynamic shell values, f-strings, escaped/triple-quoted shell literals, non-integer numeric shell values, tuples, sets and comprehensions','B605 removed os.popen2/3/4, commands and popen2 APIs, keyword-only or unpacked command arguments','instance-method resolution','cryptography.decrepit namespace']},
    finding_validation:'literal published rule diagnostics attached to exact caller-supplied API spans; no runtime inference',
    review_input:{sha256:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''),encoding:'UTF-8',
      unicode_characters:Array.from(text).length,line_segments:text.split(/\r\n|\r|\n/).length,source_preserved:true},
    attribution:'Diagnostic text and categories from Bandit 1.8.6 (PyCQA contributors), Apache-2.0; custom bounded lexical selection, not Bandit execution.'};
}

/* Bandit diagnostic data licence and retained upstream notices:

                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

bandit-calls
#
# Copyright 2016 Hewlett-Packard Development Company, L.P.
#
# SPDX-License-Identifier: Apache-2.0
bandit-exec-rule
#
# Copyright 2014 Hewlett-Packard Development Company, L.P.
#
# SPDX-License-Identifier: Apache-2.0
bandit-yaml-rule
#
# Copyright (c) 2016 Rackspace, Inc.
#
# SPDX-License-Identifier: Apache-2.0
bandit-requests-rule
#
# Copyright 2014 Hewlett-Packard Development Company, L.P.
#
# SPDX-License-Identifier: Apache-2.0
bandit-shell-rule
#
# Copyright 2014 Hewlett-Packard Development Company, L.P.
#
# SPDX-License-Identifier: Apache-2.0
*/
