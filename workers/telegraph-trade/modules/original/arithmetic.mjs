var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
var MONEYISH = /([a-z][a-z /_-]{1,28}?)[\s:=-]+(?:[$€£¥]\s*)?(-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)/gi;
function extractAmounts(text) {
  const out = {};
  const s = String(text || "");
  let m;
  while (m = MONEYISH.exec(s)) {
    const label = m[1].trim().toLowerCase().replace(/\s+/g, " ");
    const num2 = Number(m[2].replace(/,/g, ""));
    if (Number.isFinite(num2) && !(label in out)) out[label] = num2;
  }
  return out;
}
__name(extractAmounts, "extractAmounts");
var LINEISH = /(\d+(?:\.\d+)?)\s*(?:x|\*|@)\s*(?:[$€£¥]\s*)?(\d+(?:,\d{3})*(?:\.\d+)?)\s*=\s*(?:[$€£¥]\s*)?(\d+(?:,\d{3})*(?:\.\d+)?)/gi;
function extractLines(text) {
  const out = [];
  const s = String(text || "");
  let m;
  while (m = LINEISH.exec(s)) {
    out.push({ qty: Number(m[1]), unit: Number(m[2].replace(/,/g, "")), stated: Number(m[3].replace(/,/g, "")) });
  }
  return out;
}
__name(extractLines, "extractLines");
var near = /* @__PURE__ */ __name((a, b, tol = 0.01) => Math.abs(a - b) <= tol + 1e-9, "near");
var money = /* @__PURE__ */ __name((n) => (Math.round(n * 100) / 100).toFixed(2), "money");
function arithmeticChecks(text) {
  const a = extractAmounts(text);
  const lines = extractLines(text);
  const checks = [];
  const issues = [];
  for (const ln of lines) {
    const want = ln.qty * ln.unit;
    if (near(want, ln.stated)) checks.push(`line ${ln.qty} x ${money(ln.unit)} = ${money(ln.stated)} is correct`);
    else issues.push(`line ${ln.qty} x ${money(ln.unit)} should be ${money(want)}, stated ${money(ln.stated)}`);
  }
  const sub = a.subtotal ?? a["sub total"] ?? a["net total"] ?? a["net amount"];
  const tax = a.tax ?? a.vat ?? a.gst ?? a["sales tax"];
  const ship = a.shipping ?? a.freight ?? a.delivery ?? 0;
  const total = a.total ?? a["grand total"] ?? a["total due"] ?? a["amount due"] ?? a["invoice total"];
  if (sub != null && total != null) {
    const want = sub + (tax || 0) + (ship || 0);
    if (near(want, total)) checks.push(`subtotal ${money(sub)}${tax ? ` + tax ${money(tax)}` : ""}${ship ? ` + shipping ${money(ship)}` : ""} = total ${money(total)} is correct`);
    else issues.push(`subtotal ${money(sub)}${tax ? ` + tax ${money(tax)}` : ""}${ship ? ` + shipping ${money(ship)}` : ""} should be ${money(want)}, stated total ${money(total)}`);
  }
  if (lines.length) {
    const lineSum = lines.reduce((s, l) => s + l.stated, 0);
    if (sub != null) {
      if (near(lineSum, sub)) checks.push(`line items sum to the subtotal ${money(sub)}`);
      else issues.push(`line items sum to ${money(lineSum)}, stated subtotal ${money(sub)}`);
    } else if (total != null && tax == null && ship === 0) {
      if (near(lineSum, total)) checks.push(`line items sum to the total ${money(total)}`);
      else issues.push(`line items sum to ${money(lineSum)}, stated total ${money(total)}`);
    }
  }
  return { checks, issues, amounts: a, lines: lines.length };
}
__name(arithmeticChecks, "arithmeticChecks");

export { arithmeticChecks };
