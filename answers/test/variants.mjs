// Paraphrase checks written for this project: each line is [route, question, regex the answer must match].
import { URL } from "node:url";
import handler from "../api/index.js";
const T = [
 ["hashprice", "Compute the subsidy-only hashprice (USD/TH/s/day) for 2026-02-03 given 880.4 EH/s of hashrate and a BTC price of $70,250.", /\$0\.0359 per TH\/s/],
 ["hashprice", "On 2026-09-15 the network ran at 1,020 EH/s and BTC traded at $80,000. What is the block-subsidy hashprice per TH/s per day?", /\$0\.0353 per TH\/s/],
 ["hashprice", "With 950 EH/s and BTC at $65,000, how much would a 200 TH/s ASIC earn per day from subsidy alone?", /\$6\.16 per day/],
 ["hashprice", "Subsidy-only revenue per PH/s per day in sats at 900 EH/s?", /sats per PH\/s per day/],
 ["payment", "Is GB29 NWBK 6016 1331 9268 19 a valid IBAN?", /valid/i],
 ["payment", "iban check: DE44500105175407324931 - ok?", /valid/i],
 ["payment", "Please verify routing number 121000358.", /valid/i],
 ["payment", "Does 5555555555554444 pass the Luhn check? What network is it?", /MASTERCARD/],
 ["payment", "Validate the card 378282246310005 (yes or no first).", /^Yes/],
 ["payment", "BIN 457173: which network and bank?", /VISA/],
 ["macro", "What was the annual CPI inflation rate in Turkey in 2022?", /Turkey recorded .*% for annual consumer price inflation in 2022/],
 ["macro", "Unemployment rate for South Africa, 2021?", /South Africa recorded .*unemployment rate in 2021/],
 ["macro", "How large was the Netherlands' GDP in current USD in 2022?", /Netherlands recorded \$.* trillion for GDP/],
 ["macro", "What is the population of Nigeria as of 2022?", /Nigeria recorded .* for population in 2022/],
 ["macro", "Real GDP growth in Argentina during 2022", /Argentina recorded .*real GDP growth rate in 2022/],
 ["yield", "What is the current APY on the WBTC pool in aave-v3 on Ethereum?", /APY/],
 ["yield", "Give me the annualised yield and TVL of lido's STETH pool on Ethereum.", /TVL/],
 ["yield", "Yield for USDC on compound-v3 Arbitrum?", /APY/],
 ["validator", "Ethereum validator #100000: is it slashed and what is its status?", /Validator 100000/],
 ["validator", "What's the exit epoch for validator 50000?", /Exit epoch/],
 ["cve", "NVD base score for CVE-2023-23397 under CVSS 3.1?", /9\.8/],
 ["cve", "How severe is CVE-2021-3156? Give the CVSS v3 base score.", /7\.8/],
 ["finance", "What's the 24h trading volume of Solana?", /24h trading volume of Solana/],
 ["finance", "Live USD price of XRP?", /price of XRP/i],
 ["finance", "Tell me the market cap of Avalanche.", /market capitali[sz]ation of Avalanche/],
 ["filing", "What did the 2026-05-20 8-K from Analog Devices (ADI) report? List the items.", /Item 2\.02/],
 ["research", "For Chile, relate the female and male WDI life expectancy at birth across 2000 and 2020 and give the change in the gap in years.", /gap/],
];
let pass = 0;
for (const [route, q, re] of T) {
  const u = new URL("https://x.test/" + route); u.searchParams.set("question", q);
  const res = { setHeader() {}, end(b) { this.body = b; } };
  const t = Date.now();
  await handler({ url: u.pathname + u.search, headers: { "x-forwarded-for": "10.9.9.9" } }, res);
  const j = JSON.parse(res.body); const a = String(j.answer);
  const okk = re.test(a); if (okk) pass++;
  console.log(okk ? "ok  " : "FAIL", route.padEnd(9), `${Date.now() - t}ms`, okk ? "" : `| ${q.slice(0, 70)} => ${a.slice(0, 160)} ${j.reason || ""}`);
}
console.log(`${pass}/${T.length}`);
