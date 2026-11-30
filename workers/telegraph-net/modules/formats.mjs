// Literal tabular and repeated-record extraction. No inferred types or values.
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const blocked = k => ["__proto__", "constructor", "prototype"].includes(k);

// RFC 6901: ~1 represents '/', ~0 represents '~'. Keys are exact and scoped.
export function jsonPointer(root, pointer) {
  if (!pointer.startsWith("/") || /~(?![01])/g.test(pointer)) return null;
  const parts = pointer.slice(1).split("/").map(p => p.replace(/~1/g, "/").replace(/~0/g, "~"));
  if (parts.length > 64 || parts.some(blocked)) return null;
  let value = root;
  for (const key of parts) {
    if (Array.isArray(value) && !/^(?:0|[1-9]\d*)$/.test(key)) return null;
    if (!value || typeof value !== "object" || !own(value, key)) return null;
    value = value[key];
  }
  return { value, path: pointer };
}

export function csvDocument(raw, media = "") {
  const explicit = /(?:text|application)\/(?:csv|tab-separated-values)/i.test(media);
  const header = raw.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0];
  const delimiter = /tab-separated-values/i.test(media) || (!header.includes(",") && header.includes("\t")) ? "\t" : ",";
  // Keep autodetection limited to identifier-style headers. RFC 4180 permits
  // quoting the same label without changing its meaning. Embedded delimiters,
  // multiline labels and arbitrary quoted prose still require a declared type.
  if (!explicit) {
    if (!raw.includes("\n") || !header.includes(delimiter)) return null;
    const allowQuoted = delimiter === "," && header.length <= 4096;
    const identifier = /^[\p{L}_][\p{L}\p{M}\p{Nd}_ .-]*$/u;
    if (!header.split(delimiter).every(s => identifier.test(s) || (allowQuoted && s.startsWith('"') && s.endsWith('"') && identifier.test(s.slice(1,-1))))) return null;
  }
  const records = [], row = [];
  let field = "", quoted = false, closed = false, started = false;
  function cell() { row.push(field); field = ""; closed = false; started = false; }
  function record() {
    cell();
    if (!(row.length === 1 && row[0] === "")) records.push(row.splice(0)); else row.length = 0;
    if (records.length > 50000) throw new Error("CSV row limit exceeded");
  }
  const source = raw.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"') {
        if (source[i+1] === '"') { field += '"'; i++; }
        else { quoted = false; closed = true; }
      } else field += c;
    } else if (c === delimiter) cell();
    else if (c === "\r" || c === "\n") {
      if (c === "\r" && source[i+1] === "\n") i++;
      record();
    } else if (c === '"' && !started && !field) { quoted = true; started = true; }
    else {
      if (closed || c === '"') throw new Error("Malformed CSV quoting");
      field += c; started = true;
    }
  }
  if (quoted) throw new Error("Unclosed CSV field");
  if (field || row.length || started || closed) record();
  if (records.length < 2) return null;
  const headers = records.shift();
  if (headers.length < 2 || new Set(headers).size !== headers.length || headers.some(k => !k || blocked(k))) {
    if (explicit) throw new Error("CSV requires unique nonempty safe headers");
    return null;
  }
  if (records.some(r => r.length !== headers.length)) throw new Error("CSV column count mismatch");
  const rows = records.map(values => Object.fromEntries(headers.map((name,i) => [name, values[i]])));
  return { text:raw, title:"", metadata:{}, object:rows, root:rows, headers, format:"csv" };
}

export function tabularField(doc, field) {
  if (doc.format !== "csv" || !doc.headers.includes(field)) return null;
  return { value:doc.root.map(row => row[field]), path:`rows[].${field}`, matches:doc.root.map((row,i) => ({ value:row[field], path:`rows.${i}.${field}` })) };
}

export function repeatedPath(root, path) {
  if (!/(?:\[\*?\]|(?:^|\.)\*(?:\.|$))/.test(path)) return null;
  const parts = path.replace(/\[\*?\]/g,".*").replace(/\[(\d+)\]/g,".$1").replace(/^\./,"").split(".");
  if (parts.length > 64 || parts.some(p => !p || blocked(p))) return null;
  let visited = 0, expanded = false;
  function select(value, index, location) {
    if (++visited > 50000) throw new Error("JSON path visit limit exceeded");
    if (index === parts.length) return [{value:value ?? null,path:location}];
    const key = parts[index];
    if (key === "*") {
      if (!value || typeof value !== "object") return [{value:null,path:location}];
      expanded = true;
      return Object.entries(value).filter(([k]) => !blocked(k)).flatMap(([k,v]) => select(v,index+1,location ? `${location}.${k}` : k));
    }
    if (!value || typeof value !== "object" || !own(value,key)) return [{value:null,path:location ? `${location}.${key}` : key}];
    return select(value[key],index+1,location ? `${location}.${key}` : key);
  }
  const matches = select(root,0,"");
  if (!expanded) return null;
  // Preserve order, duplicate values and null slots. Do not collapse records.
  return { value:matches.map(m => m.value), path, matches };
}
