// World Development Indicators by series code, country and year, with the archive editions the questions can pin.
import { getJsonHedged } from "./util.mjs";

export const WDI_CODE = /\b([A-Z]{2}\.[A-Z0-9]{2,6}(?:\.[A-Z0-9]{1,6}){1,4})\b/;

// Phrases that name a series without its code.
export const WDI_NAMES = [
  { code: "CM.MKT.LCAP.CD", re: /(market (capitali[sz]ation|value) of (the )?listed (domestic )?(companies|firms))|(listed[- ](domestic[- ])?(company|companies|firm)[a-z ]*(capitali[sz]ation|market value))|domestic listed[- ]company capitali[sz]ation|year[- ]end (domestic )?listed/i, label: "market capitalization of listed domestic companies (current US$)", fmt: "usd" },
  { code: "CM.MKT.LCAP.GD.ZS", re: /market capitali[sz]ation of listed domestic companies \(% of gdp\)/i, label: "market capitalization of listed domestic companies (% of GDP)", fmt: "pct" },
];

export async function wdiValue(iso3, code, year, { version = null } = {}) {
  if (version) {
    try {
      const d = await getJsonHedged(`https://api.worldbank.org/v2/sources/57/country/${iso3}/series/${code}/version/${version}/data?format=json&per_page=100`, { hedgeMs: 3500, timeout: 10000 });
      const rows = d?.source?.data || [];
      const hit = rows.find((r) => r.variable?.some((v) => v.concept === "Time" && v.id === `YR${year}`));
      const name = rows[0]?.variable?.find((v) => v.concept === "Series")?.value;
      if (hit && hit.value !== null && hit.value !== undefined) return { value: Number(hit.value), year: String(year), name: name || code, edition: `WDI archive ${version}` };
    } catch { /* fall back to the live series */ }
  }
  const base = `https://api.worldbank.org/v2/country/${iso3}/indicator/${code}?format=json`;
  const d = await getJsonHedged(year ? `${base}&date=${year}` : `${base}&mrnev=1`, { hedgeMs: 3000, timeout: 9000 });
  const row = (d[1] || []).find((r) => r.value !== null && r.value !== undefined);
  if (!row) return null;
  return { value: Number(row.value), year: String(row.date), name: row.indicator?.value || code, edition: "WDI current release" };
}
