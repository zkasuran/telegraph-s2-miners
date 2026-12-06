# telegraph-answers

45 Telegraph routes behind one Vercel function: twelve first-wave miners and 33 intent routes built on one answer engine (`lib/engine.mjs`). Six answer from a public source or an algorithm alone. Three read data first and hand concept questions to a language model. Three are language-model miners. Every route answers HTTP 200 JSON with `answer`, `summary` and `confidence`. Every route takes the user's whole question as `question`.

| Route | Miner slug | Intent | What it does |
|---|---|---|---|
| `/hashprice` | `0-zk-hashprice-calc` | MINING_HASHPRICE_VERIFY_GENERAL | Hashprice from the date, hashrate, BTC price and miner size in the question. For a bare block height it reads the block difficulty from mempool.space. |
| `/payment` | `0-zk-payment-check` | PAYMENT_METHOD_VERIFY_GENERAL | IBAN mod-97 with country length, ABA 3-7-1 checksum, Luhn with network length rules, BIN lookup (network, issuer, country). |
| `/macro` | `0-zk-worldbank-macro` | MACRO_ECONOMIC_INDICATOR_GENERAL | World Bank indicator for a country and year. Concept questions go to the language model. |
| `/validator` | `0-zk-beacon-validator` | VALIDATOR_PERFORMANCE_VERIFY_GENERAL | Status, slashed flag, effective balance, activation and exit epoch of one beacon-chain validator. |
| `/cve` | `0-zk-cve-nvd` | CVE_LOOKUP_CVSS | CVSS base score from NVD, with the CVE.org record as the second source. |
| `/yield` | `0-zk-yield-llama` | CRYPTO_YIELD_RATE_GENERAL | APY and TVL of a DeFi pool from the DefiLlama yields index (15,000 pools). |
| `/finance` | `0-zk-coin-market` | FINANCIAL_DATA_GENERAL | Price, market cap, volume, all-time high and low for the top 500 crypto assets. CoinGecko first, CoinPaprika second. |
| `/research` | `0-zk-research-wdi` | RESEARCH_SYNTHESIS_GENERAL | Female-minus-male life expectancy gap between two years computed from the World Bank series or from the figures quoted in the question. Other questions go to the language model. |
| `/knowledge` | `0-zk-telegraph-docs` | TELEGRAPH_KNOWLEDGE_GENERAL | BM25 retrieval over the 43 pages of docs.telegraphprotocol.com, then a model answer that cites the pages used. General questions are answered directly. |
| `/code` | `0-zk-code-llm` | CODE_GENERATION_GENERAL | Working function for the task, keeping the signature and example asserts it states. |
| `/filing` | `0-zk-filing-edgar` | REGULATORY_FILING_MONITOR_GENERAL | SEC EDGAR: 8-K items on a date with their titles, fiscal year and filing date of the latest 10-K as of a date, latest 10-Q or 8-K. |
| `/audit` | `0-zk-contract-audit` | SMART_CONTRACT_AUDIT_GENERAL | Fetches the pinned GitHub source or the verified source of an address, then reviews it with a model that quotes only fetched code. |

## Intent routes

Each route answers one Telegraph intent. Code fetches the facts from the public source first. A language model writes the paragraph only where the answer needs prose. Code checks every typed field (enum values, ranges, booleans). Every response carries `verdict`, `reason`, `confidence`, the intent's own fields and its `sources`.

| Route | Intent | Sources and method |
|---|---|---|
| `/product` | PRODUCT_AUTHENTICITY | NAFDAC public alerts (WordPress API) matched against the batch, GTIN and EAN check digits with GS1 prefixes, listing evidence |
| `/shipment` | SHIPMENT_DELAY_RISK | Route, mode and season reasoning with level and probability kept consistent |
| `/game` | GAME_RESULT | ESPN scoreboards for NFL, NBA, MLB, NHL, college and 35 soccer leagues and cups |
| `/regression` | REGRESSION_VERIFY | Per-engine pass counts in test262-fyi/data at the pinned commit, lost files listed exactly |
| `/loan` | LOAN_INTEREST_RATE_QUOTE | Treasury Fiscal Data average interest rates, FRED benchmark series, Bank of Canada Valet |
| `/threat` | THREAT_IP_REPUTATION | Spamhaus DROP, FireHOL level 1, Tor exits, blocklist.de, Feodo, Emerging Threats, CINS Army, RIPEstat, reverse DNS |
| `/purchase-order` | PURCHASE_ORDER_VERIFY | Register rows parsed from the request, literal supplier comparison |
| `/extract` | CONTENT_EXTRACTION | Crossref records and fetched pages (public-address guard), field extraction |
| `/synthesis` | RESEARCH_SYNTHESIS | World Bank WDI gaps, OpenCitations Meta and Crossref records, OpenAlex abstracts |
| `/air` | AIR_QUALITY_INDEX | EPA AirData daily county AQI by AQS key, Open-Meteo CAMS air quality |
| `/event` | EVENT_OUTCOME_RESOLUTION | ESPN final scores, Wikipedia text, resolution criteria applied as stated |
| `/text-authenticity` | TEXT_AUTHENTICITY_CHECK | Wikiquote, Wikisource and Wikipedia phrase search, Crossref DOI check |
| `/dns` | DNS_RECORD_LOOKUP | Cloudflare and Google DNS over HTTPS compared |
| `/summarize` | TEXT_SUMMARIZATION | Given text, fetched page or Wikipedia introduction, faithful to the source |
| `/weather` | WEATHER_FORECAST_VERIFY | Open-Meteo ERA5 archive, NOAA NCEI GHCN-Daily, climatology for future dates, forecast error |
| `/chat` | CHAT_COMPLETION | Direct answers with a Likely or Unlikely lead for will-it-happen questions |
| `/audit` | SMART_CONTRACT_AUDIT | Pinned GitHub or verified contract source, then review |
| `/datacenter` | DATACENTER_TELEMETRY_VERIFY | Zenodo 14163174 workbooks read in code (zip and sheet XML), ASHRAE and Uptime Institute grading |
| `/security` | SECURITY_REVIEW | CWE rule scan of code, OSV.dev counts with aliases merged |
| `/route` | OPTIMAL_EXECUTION_ROUTE | ParaSwap, KyberSwap and Uniswap V3 QuoterV2 live quotes |
| `/uptime` | SERVER_UPTIME_MONITOR | Two timed probes with DNS, TCP, TLS and first-byte timings, public addresses only |
| `/caption` | IMAGE_CAPTIONING | Image fetched with SHA-256 check, vision model caption |
| `/fare` | FARE_RULE_VERIFY | Fare family, booking class and DOT or EU refund rules |
| `/vendor` | VENDOR_VERIFY | GLEIF LEI records, EU VIES VAT check |
| `/papers` | ACADEMIC_SEARCH | OpenAlex journal articles with date and citation ordering, OpenCitations Meta |
| `/vessel` | VESSEL_TELEMETRY_VERIFY | Wikidata identity by IMO, Fintraffic Digitraffic AIS |
| `/query` | RESEARCH_QUERY | OpenAlex abstracts, OpenCitations Meta, Crossref, World Bank |
| `/plagiarism` | PLAGIARISM_DETECTION | Wikisource phrase search, 4-word overlap, numbered location |
| `/task-quality` | TASK_EXECUTION_QUALITY | Fact-by-fact check of the result against the task text and Wikipedia |
| `/fraud` | FRAUD_RISK | OFAC SDN address lists, ScamSniffer lists, OpenPhish, threat feeds, RDAP age, Luhn, Ethereum state |
| `/storm` | STORM_ALERT | Open-Meteo gusts, rain and CAPE, NWS alerts, scored 0 to 1 |
| `/credit` | CREDIT_SCORE_VERIFY | FICO and VantageScore bands, DTI, utilization and inquiry benchmarks |
| `/email` | EMAIL_SECURITY | SPF, DKIM selectors, DMARC, MTA-STS and TLS-RPT over DNS over HTTPS |

`tools/smoke33.py` calls all 33 on the deployed URL with one fresh question each. `tools/build_g33.py` writes the descriptors that point the live single-intent miners at these routes.

## Checks run

- IBAN, ABA, Luhn and BIN network rules: 16 of 16 public test vectors pass (`test/pay.mjs`).
- CVE route against NVD: Log4Shell 10.0, libwebp 8.8, xz 10.0, Heartbleed 7.5, BlueKeep 9.8.
- Hashprice figures reproduced by hand from the formula (for example 450 BTC a day x $71,500 / 870.3 EH/s = $0.0370 per TH/s per day).
- Code route: 6 of 6 fresh tasks pass their Python asserts (`test/code_eval.mjs`).
- Filing route against EDGAR: 8-K items with titles, latest 10-K as of a date, latest 10-Q, matched from company names and tickers.
- Audit route: reentrancy and missing access control found on fresh snippets. The Uniswap V2 `initialize` guard was quoted exactly from the pinned source.
- `smoke.py` calls every first-wave route on the deployed URL with fresh questions: every route answered in 0.4 to 2.8 seconds.
- `smoke33.py` calls the 33 intent routes: all 33 answered with a typed response (0.4 to 6.5 seconds, data routes under 2 seconds).

## Run it

```
node test/local-server.mjs          # http://127.0.0.1:4177/<route>?question=...
node test/call.mjs cve "What is the CVSS v3.1 base score of CVE-2021-44228?"
```

The model routes read `GMI_API_KEY` from the environment (`LLM_MODEL` defaults to `Qwen/Qwen3.8-Flash`) and cap calls per hour. The key is never in the repository.

`tools/build_yamls.py` writes the descriptors in `descriptors/`. `tools/build_docs_corpus.py` refreshes `lib/docs-corpus.mjs` from the public docs. `tools/smoke.py` calls every route.

Licence: Apache-2.0.
