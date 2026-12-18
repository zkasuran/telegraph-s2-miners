# Telegraph Season II, Miners: registered miners, their descriptors and Worker code

Season II of the Telegraph hackathon, track Miners. One wallet (`0x8b22...5287`) registered the miners in this repository on the Telegraph devnode (Ethereum Sepolia testnet). Solo entry by zkasuran. The same entry also holds the Evaluators track ([telegraph-s2-scorers](https://github.com/zkasuran/telegraph-s2-scorers)) and the Apps track ([paydate](https://github.com/zkasuran/paydate)).

## What is here

- `miners/<slug>/`: one folder per listed miner. `descriptor.yaml` is the node's record of the miner. `README.md` says what it does, gives a sample request and lists the evidence.
- `workers/<worker>/`: the bundled code of the Cloudflare Workers that serve the miners. `worker.json` lists the binding names only, never a value.
- `aliases/` and `mix/`: the descriptors of the miners registered on 1 December that sort first on a tie or read one source. They are in the index like the others.
- `DEMO.md`: real calls with real answers, captured live. This is the written equivalent of a screen recording.
- `fix/`: what the node's disqualification rule did to us and what was changed, with the transactions.
- `submission/`: the exact payloads sent to the submission form.

## How to check a miner

1. Open `miners/<slug>/README.md` and run the `curl` line. No key or account is needed.
2. Compare the answer with `descriptor.yaml`.
3. Open https://devnode.telegraphprotocol.com/api/miners and find the slug to see the node's registration, intent, epoch, rank and score.

## Honest status

All miners are registered on a testnet. No production or paying-customer claim is made.

<!-- ready:stats -->
Measured 2026-12-18 01:12 UTC from the node (devnode.telegraphprotocol.com: `/api/miners`, `/miner-status`):

- Registered and active under the wallet: 431 miners. 431 are in the index below and in the Track 1 submission.
- 7 of them are tie-break aliases ([aliases/](aliases/README.md)) and 6 are single-source miners ([mix/](mix/README.md)). Their entries say so.
- Scored by the node: 428 of 431.
- Miner-intent pairs: 452. 451 online, 1 offline.
- Rank 1 on 28 intents in epoch 214 (ties count).
- Registration numbers in the index and in each descriptor are the node's current registration ids.

Pairs that are not online now:

- `zk-shipatlas` on SHIP_RATE_ETA_GENERAL: offline (spot check: empty answer, 2 times in a row)

Known issues (10 miners, each also in the miner's own README):

- `preflight-ssl-verification`: The host (Vercel) has disabled this deployment (HTTP 402), so the miner does not answer until it is redeployed.
- `zk-cve-triage`: Calls the NVD API without a key, which allows 5 requests per 30 seconds per address, so a burst of different CVE ids can return 429.
- `zk-sanction`: The compiled sanctions data is older than the official list, so the miner refuses with source_changed until it is rebuilt. The refusal is sent as an HTTP 200 answer with status unavailable (the original status 503 is kept in the body).
- `zk-sanctionsglobal`: The compiled sanctions data is older than an official list, so the miner refuses with source_changed until it is rebuilt. The refusal is sent as an HTTP 200 answer with status unavailable (the original status 503 is kept in the body).
- `zk-sanctionsliteral`: The compiled sanctions data is older than an official list, so the miner refuses with source_changed until it is rebuilt. The refusal is sent as an HTTP 200 answer with status unavailable (the original status 503 is kept in the body).
- `zk-sanctionsplus`: The compiled sanctions data is older than an official list, so the miner refuses with source_changed until it is rebuilt. The refusal is sent as an HTTP 200 answer with status unavailable (the original status 503 is kept in the body).
- `zk-sanctionswide`: The compiled sanctions data is older than an official list, so the miner refuses with source_changed until it is rebuilt. The refusal is sent as an HTTP 200 answer with status unavailable (the original status 503 is kept in the body).
- `zk-sanmatch`: The compiled sanctions data is older than the official list, so the miner refuses with source_changed until it is rebuilt. The refusal is sent as an HTTP 200 answer with status unavailable (the original status 503 is kept in the body).
- `zk-shipatlas`: The node lists SHIP_RATE_ETA as offline on 2026-12-18.
- `zkasuran-s2-chat`: In epochs 98 and 100 the node recorded miner error 502 invalid_model_brief: the chat handler refused a model brief over 80 characters instead of shortening it and it stopped at its daily budget of 20 calls. On 2026-12-02 the Worker was changed to cut an over-long brief at a word boundary, to store replies for 6 hours and to allow 48 calls a day.
<!-- /ready:stats -->

- On 2026-11-30 the node had disqualified 170 of our 402 miner-intent pairs, because any reply that is not HTTP 2xx counts as no answer and our miners refused with HTTP errors. The cause, the fix (an answer shape that sends refusals as HTTP 200, longer RPC timers for the route miners, 169 requalification transactions) and the numbers are in [fix/](fix/README.md).
- The descriptor file each miner registered is in `zkasuran/telegraph-catalog-miners` (`s2/` and other folders). Each miner's README gives its exact URL. The `descriptor.yaml` in each folder here is the node's current record of the miner.
- Missions are matched from the official mission list when the intent is listed. Each README says when a match is only the closest fit.

## Index

| Miner | Registration | Name | Missions | Worker |
|---|---|---|---|---|
| [`0-finwire-currency-exchange`](miners/0-finwire-currency-exchange) | 6279 | FinWire Currency Exchange (alias) | Stablecoin | `telegraph-fin` |
| [`0-fxmix-boc`](miners/0-fxmix-boc) | 6288 | FX rate from the Bank of Canada | Stablecoin | `telegraph-mix` |
| [`0-fxmix-erapi`](miners/0-fxmix-erapi) | 6286 | FX rate from open.er-api.com | Stablecoin | `telegraph-mix` |
| [`0-fxmix-erapi4`](miners/0-fxmix-erapi4) | 6287 | FX rate from ExchangeRate-API v4 | Stablecoin | `telegraph-mix` |
| [`0-fxmix-fawaz`](miners/0-fxmix-fawaz) | 6285 | FX rate from the fawazahmed0 currency API | Stablecoin | `telegraph-mix` |
| [`0-netwire-ssl`](miners/0-netwire-ssl) | 6278 | NetWire SSL Verification (alias) | Model Economy | `telegraph-net` |
| [`0-sslmix-handshake`](miners/0-sslmix-handshake) | 6292 | TLS certificate validity from a direct handshake | Model Economy | `telegraph-mix` |
| [`0-tradewire-social-bot-detection`](miners/0-tradewire-social-bot-detection) | 6283 | TradeWire Social Bot Detection (alias) | Conflict Intelligence, Consumer Platform | `telegraph-trade` |
| [`0-verifywire-fx-now`](miners/0-verifywire-fx-now) | 6280 | VerifyWire FX Now (alias) | Stablecoin | `telegraph-verify` |
| [`0-wxmix-metno`](miners/0-wxmix-metno) | 6290 | Air temperature from MET Norway | Resources and Agriculture | `telegraph-mix` |
| [`0-zk-airtemp`](miners/0-zk-airtemp) | 6295 | SkyWire Observed Air Temperature (alias) | Resources and Agriculture | `telegraph-sky` |
| [`0-zk-beacon-validator`](miners/0-zk-beacon-validator) | 6330 | Ethereum beacon-chain validator state | Asset Management, Mining and Power | `telegraph-answers` |
| [`0-zk-code-llm`](miners/0-zk-code-llm) | 6336 | Code generation from a task description | Autonomous Systems, Model Economy | `telegraph-answers` |
| [`0-zk-contract-audit`](miners/0-zk-contract-audit) | 6338 | Smart contract security review with fetched source | Exchange, Web3 Native and DeFi | `telegraph-answers` |
| [`0-zk-cve-nvd`](miners/0-zk-cve-nvd) | 6331 | CVSS base score of a CVE from NVD | Model Economy | `telegraph-answers` |
| [`0-zk-holders-fresh`](miners/0-zk-holders-fresh) | 6284 | ChainWire Dated Holder Observations (alias) | Web3 Native and DeFi | `telegraph-chain` |
| [`0-zk-payment-check`](miners/0-zk-payment-check) | 6340 | IBAN, ABA, card and BIN validity checks | Stablecoin | `telegraph-answers` |
| [`0-zk-usd-price`](miners/0-zk-usd-price) | 6282 | ZK USD Spot Price (alias) | Web3 Native and DeFi | `telegraph-fin` |
| [`0-zk-yield-llama`](miners/0-zk-yield-llama) | 6342 | DeFi pool APY from DefiLlama | Asset Management, Stablecoin | `telegraph-answers` |
| [`aiwire-language-generation`](miners/aiwire-language-generation) | 2952 | AIWire Language Generation | Personal Agent | `telegraph-ai` |
| [`aiwire-sentiment-analysis`](miners/aiwire-sentiment-analysis) | 2950 | AIWire Sentiment Analysis | Conflict Intelligence, Legal | `telegraph-ai` |
| [`aiwire-text-classification`](miners/aiwire-text-classification) | 2951 | AIWire Text Classification | Autonomous Systems, Consumer Platform | `telegraph-ai` |
| [`arxiv-preprint-search`](miners/arxiv-preprint-search) | 6364 | arXiv preprint search | Personal Agent | `telegraph-answers-p2` |
| [`assistwire-chatbot-conversation`](miners/assistwire-chatbot-conversation) | 4422 | AssistWire Chatbot Conversation | Model Economy | `telegraph-assist` |
| [`assistwire-customer-ticket-resolution`](miners/assistwire-customer-ticket-resolution) | 4423 | AssistWire Customer Ticket Resolution | Consumer Automation | `telegraph-assist` |
| [`assistwire-llm-output-evaluation`](miners/assistwire-llm-output-evaluation) | 4424 | AssistWire LLM Output Evaluation | Consumer Platform, Model Economy | `telegraph-assist` |
| [`assistwire-task-execution-quality`](miners/assistwire-task-execution-quality) | 4425 | Task result quality check | Autonomous Systems, Mining and Power | `telegraph-answers` |
| [`assistwire-telegraph-knowledge`](miners/assistwire-telegraph-knowledge) | 4426 | AssistWire Telegraph Knowledge | Personal Agent | `telegraph-assist` |
| [`audiowire-speech-to-text`](miners/audiowire-speech-to-text) | 5934 | AudioWire Speech to Text | Personal Agent | `telegraph-audio` |
| [`audiowire-text-to-speech`](miners/audiowire-text-to-speech) | 5935 | AudioWire Text to Speech | Personal Agent | `telegraph-audio` |
| [`chainwire-holder-count`](miners/chainwire-holder-count) | 5375 | ChainWire Token Holder Count | Web3 Native and DeFi | `telegraph-chain` |
| [`chainwire-tx-lookup`](miners/chainwire-tx-lookup) | 5404 | ChainWire Transaction Lookup | Web3 Native and DeFi | `telegraph-chain` |
| [`chainwire-wallet-balance`](miners/chainwire-wallet-balance) | 5405 | ChainWire Wallet Balance | Web3 Native and DeFi | `telegraph-chain` |
| [`clinical-trials-research`](miners/clinical-trials-research) | 6365 | Clinical trial research answers | Model Economy | `telegraph-answers-p2` |
| [`code-review-static-scan`](miners/code-review-static-scan) | 6374 | Code review with a static scan | Exchange, Model Economy | `telegraph-answers-p2` |
| [`codewire-code-generation`](miners/codewire-code-generation) | 6048 | CodeWire Code Generation | Autonomous Systems, Model Economy | `telegraph-code` |
| [`codewire-code-patch-verify`](miners/codewire-code-patch-verify) | 6049 | CodeWire Patch Verify | Model Economy, Web3 Native and DeFi | `telegraph-code` |
| [`codewire-code-review`](miners/codewire-code-review) | 4980 | CodeWire Code Review | Exchange, Model Economy | `telegraph-code` |
| [`codewire-regression-verify`](miners/codewire-regression-verify) | 6050 | Test regression comparison | Model Economy | `telegraph-answers` |
| [`codewire-security-review`](miners/codewire-security-review) | 4982 | CodeWire Security Review | Exchange, Model Economy | `telegraph-code` |
| [`codewire-smart-contract-audit`](miners/codewire-smart-contract-audit) | 4983 | Smart contract security review | Exchange, Web3 Native and DeFi | `telegraph-answers` |
| [`codewire-vulnerability-triage`](miners/codewire-vulnerability-triage) | 4470 | CodeWire Vulnerability Triage | Model Economy, Web3 Native and DeFi | `telegraph-code` |
| [`datawire-b2b-identity-enrichment`](miners/datawire-b2b-identity-enrichment) | 4495 | DataWire B2B Identity Enrichment | Institutional Markets, Personal Agent | `telegraph-data` |
| [`datawire-corporate-registry-lookup`](miners/datawire-corporate-registry-lookup) | 4471 | DataWire Corporate Registry Lookup | Asset Management, Commodities | `telegraph-data` |
| [`datawire-macro-economic-indicator`](miners/datawire-macro-economic-indicator) | 4472 | DataWire Macro Economic Indicator | Asset Management, Commodities | `telegraph-data` |
| [`datawire-threat-intelligence`](miners/datawire-threat-intelligence) | 4473 | DataWire Threat Intelligence | Model Economy | `telegraph-data` |
| [`datawire-vendor-verify`](miners/datawire-vendor-verify) | 4474 | Vendor registration check | Personal Agent | `telegraph-answers` |
| [`european-company-registers`](miners/european-company-registers) | 6370 | Company register lookup | Asset Management, Commodities | `telegraph-answers-p2` |
| [`factwire-ai-text-detection`](miners/factwire-ai-text-detection) | 4409 | FactWire AI Text Detection | Personal Agent | `telegraph-fact` |
| [`factwire-content-verification`](miners/factwire-content-verification) | 4408 | FactWire Content Verification | Consumer Platform | `telegraph-fact` |
| [`factwire-contract-obligation-audit`](miners/factwire-contract-obligation-audit) | 4421 | FactWire Contract Obligation Audit | Asset Management, Consumer Automation | `telegraph-fact` |
| [`factwire-document-authenticity`](miners/factwire-document-authenticity) | 4419 | FactWire Document Authenticity | Autonomous Systems, Commodities | `telegraph-fact` |
| [`factwire-fact-check`](miners/factwire-fact-check) | 4406 | FactWire Fact Check | Asset Management, Conflict Intelligence | `telegraph-fact` |
| [`factwire-product-authenticity`](miners/factwire-product-authenticity) | 4420 | Product authenticity assessment | Consumer Automation, Consumer Platform | `telegraph-answers` |
| [`factwire-text-authenticity`](miners/factwire-text-authenticity) | 4407 | Quote and text authenticity check | Consumer Platform | `telegraph-answers` |
| [`fda-drug-research`](miners/fda-drug-research) | 6366 | FDA drug information answers | Model Economy | `telegraph-answers-p2` |
| [`finwire-crypto-price`](miners/finwire-crypto-price) | 5406 | FinWire Crypto Price | Web3 Native and DeFi | `telegraph-fin` |
| [`finwire-currency-exchange`](miners/finwire-currency-exchange) | 5407 | FinWire Currency Exchange | Stablecoin | `telegraph-fin` |
| [`finwire-financial-data`](miners/finwire-financial-data) | 5408 | FinWire Financial Data | Institutional Markets, Mining and Power | `telegraph-fin` |
| [`finwire-stock-price`](miners/finwire-stock-price) | 5409 | FinWire Stock Price | Asset Management | `telegraph-fin` |
| [`finwire-tvl`](miners/finwire-tvl) | 5410 | FinWire TVL Lookup | Web3 Native and DeFi | `telegraph-fin` |
| [`flightwire-flight-availability`](miners/flightwire-flight-availability) | 4451 | FlightWire Flight Availability | Consumer Automation | `telegraph-flight` |
| [`gaswire-evm-fees`](miners/gaswire-evm-fees) | 5372 | GasWire EVM Fee Oracle | Stablecoin | `telegraph-gas` |
| [`google-news-headlines`](miners/google-news-headlines) | 6372 | News search from Google News | Personal Agent | `telegraph-answers-p2` |
| [`guardwire-api-health-check`](miners/guardwire-api-health-check) | 4443 | GuardWire API Health Check | Model Economy | `telegraph-guard` |
| [`guardwire-dns-record-lookup`](miners/guardwire-dns-record-lookup) | 4444 | DNS record lookup | Model Economy | `telegraph-answers` |
| [`guardwire-email-security`](miners/guardwire-email-security) | 4445 | Email security posture | Model Economy | `telegraph-answers` |
| [`guardwire-malware-detection`](miners/guardwire-malware-detection) | 4446 | GuardWire Malware Detection | Model Economy | `telegraph-guard` |
| [`guardwire-port-scan-audit`](miners/guardwire-port-scan-audit) | 4447 | GuardWire Port Scan Audit | Commodities | `telegraph-guard` |
| [`guardwire-server-uptime-monitor`](miners/guardwire-server-uptime-monitor) | 4448 | GuardWire Server Uptime Monitor | Consumer Automation, Mining and Power | `telegraph-guard` |
| [`guardwire-threat-ip-reputation`](miners/guardwire-threat-ip-reputation) | 4449 | IP and domain threat reputation | Model Economy | `telegraph-answers` |
| [`guardwire-url-safe`](miners/guardwire-url-safe) | 4450 | GuardWire URL Safety Check | Consumer Automation, Consumer Platform | `telegraph-guard` |
| [`langwire-sentiment-analysis`](miners/langwire-sentiment-analysis) | 4410 | LangWire Sentiment Analysis | Conflict Intelligence, Legal | `telegraph-lang` |
| [`langwire-text-classification`](miners/langwire-text-classification) | 4411 | LangWire Text Classification | Autonomous Systems, Consumer Platform | `telegraph-lang` |
| [`langwire-translation`](miners/langwire-translation) | 5411 | LangWire Translation | Consumer Platform, Legal | `telegraph-lang` |
| [`metricwire-air-quality-index`](miners/metricwire-air-quality-index) | 4984 | Air quality index by county, date and city | Resources and Agriculture | `telegraph-answers` |
| [`metricwire-grid-power-price`](miners/metricwire-grid-power-price) | 6051 | MetricWire Grid Power Price | Autonomous Systems, Conflict Intelligence | `telegraph-metric` |
| [`metricwire-live-shelf-price`](miners/metricwire-live-shelf-price) | 4986 | MetricWire Live Shelf Price | Consumer Automation, Consumer Platform | `telegraph-metric` |
| [`metricwire-loan-interest-rate-quote`](miners/metricwire-loan-interest-rate-quote) | 4987 | MetricWire Loan Interest Rate Quote | Conflict Intelligence, Institutional Markets | `telegraph-metric` |
| [`metricwire-macro-economic-indicator`](miners/metricwire-macro-economic-indicator) | 4991 | MetricWire Macro Economic Indicator | Asset Management, Commodities | `telegraph-metric` |
| [`metricwire-mining-hashprice-verify`](miners/metricwire-mining-hashprice-verify) | 4992 | MetricWire Mining Hashprice Verify | Mining and Power | `telegraph-metric` |
| [`netwire-content-extraction`](miners/netwire-content-extraction) | 5387 | NetWire Content Extraction | Legal, Personal Agent | `telegraph-net` |
| [`netwire-ip-geolocation`](miners/netwire-ip-geolocation) | 5385 | NetWire IP Geolocation | Personal Agent | `telegraph-net` |
| [`netwire-ssl`](miners/netwire-ssl) | 5384 | NetWire SSL Verification | Model Economy | `telegraph-net` |
| [`netwire-url-scan`](miners/netwire-url-scan) | 5386 | NetWire URL Scan | Model Economy | `telegraph-net` |
| [`newswire-headlines`](miners/newswire-headlines) | 5398 | NewsWire Top Headlines | Personal Agent | `telegraph-news` |
| [`newswire-search`](miners/newswire-search) | 5399 | NewsWire News Search | Personal Agent | `telegraph-news` |
| [`paydate-solana-pool-depth`](miners/paydate-solana-pool-depth) | 6301 | Paydate Treasury Intelligence | Asset Management, Exchange | `paydate` |
| [`preflight-ssl-verification`](miners/preflight-ssl-verification) | 5106 | SkyWire Source Window Forecast (alias) | Resources and Agriculture | `telegraph-sky` |
| [`pubmed-fact-check`](miners/pubmed-fact-check) | 6368 | Fact check against the medical literature | Asset Management, Conflict Intelligence | `telegraph-answers-p2` |
| [`pubmed-paper-search`](miners/pubmed-paper-search) | 6363 | PubMed paper search | Personal Agent | `telegraph-answers-p2` |
| [`riskwire-credit-score-verify`](miners/riskwire-credit-score-verify) | 4418 | Credit profile grading | Personal Agent | `telegraph-answers` |
| [`riskwire-fraud-detection`](miners/riskwire-fraud-detection) | 4415 | RiskWire Fraud Detection | Stablecoin | `telegraph-risk` |
| [`riskwire-fraud-risk`](miners/riskwire-fraud-risk) | 4416 | Fraud risk scoring | Consumer Platform, Stablecoin | `telegraph-answers` |
| [`riskwire-transaction-risk`](miners/riskwire-transaction-risk) | 4417 | RiskWire Transaction Risk | Mining and Power, Stablecoin | `telegraph-risk` |
| [`scholarwire-academic-search`](miners/scholarwire-academic-search) | 5388 | Peer-reviewed paper search | Personal Agent | `telegraph-answers` |
| [`scholarwire-research-query`](miners/scholarwire-research-query) | 5389 | ScholarWire Research Query | Model Economy | `telegraph-scholar` |
| [`scholarwire-research-synthesis`](miners/scholarwire-research-synthesis) | 5390 | Research synthesis from scholarly records | Personal Agent | `telegraph-answers` |
| [`secwire-cve-lookup`](miners/secwire-cve-lookup) | 5400 | SecWire CVE Lookup | Model Economy | `telegraph-sec` |
| [`shipwire-delivery-window-verify`](miners/shipwire-delivery-window-verify) | 4452 | ShipWire Delivery Window Verify | Consumer Automation, Consumer Platform | `telegraph-ship` |
| [`shipwire-shipment-delay-risk`](miners/shipwire-shipment-delay-risk) | 4453 | Shipment delay risk | Resources and Agriculture | `telegraph-answers` |
| [`shipwire-sla-compliance`](miners/shipwire-sla-compliance) | 4454 | ShipWire SLA Compliance | Consumer Automation, Mining and Power | `telegraph-ship` |
| [`skywire-forecast`](miners/skywire-forecast) | 5366 | SkyWire Weather Forecast | Resources and Agriculture | `telegraph-sky` |
| [`skywire-forecast-verify`](miners/skywire-forecast-verify) | 4455 | SkyWire Forecast Verify | Autonomous Systems, Commodities | `telegraph-sky` |
| [`skywire-storm-alert`](miners/skywire-storm-alert) | 5403 | Storm risk grade | Resources and Agriculture | `telegraph-answers` |
| [`skywire-weather-check`](miners/skywire-weather-check) | 5370 | SkyWire Current Weather | Resources and Agriculture | `telegraph-sky` |
| [`sportwire-game-result`](miners/sportwire-game-result) | 5392 | Final game scores | Web3 Native and DeFi | `telegraph-answers` |
| [`sportwire-score`](miners/sportwire-score) | 5391 | SportWire Live Score | Web3 Native and DeFi | `telegraph-sport` |
| [`taskwire-agent-task`](miners/taskwire-agent-task) | 4412 | TaskWire Agent Task | Personal Agent | `telegraph-task` |
| [`taskwire-task-completion`](miners/taskwire-task-completion) | 4413 | TaskWire Task Completion | Personal Agent | `telegraph-task` |
| [`telewire-cloud-resource-usage`](miners/telewire-cloud-resource-usage) | 4456 | TeleWire Cloud Resource Usage | Mining and Power, Personal Agent | `telegraph-tele` |
| [`telewire-datacenter-telemetry-verify`](miners/telewire-datacenter-telemetry-verify) | 4457 | Data centre telemetry from the WEDISTRICT dataset | Autonomous Systems, Mining and Power | `telegraph-answers` |
| [`telewire-sensor-telemetry-verify`](miners/telewire-sensor-telemetry-verify) | 4458 | TeleWire Sensor Telemetry Verify | Autonomous Systems, Consumer Platform | `telegraph-tele` |
| [`textwire-embedding-generation`](miners/textwire-embedding-generation) | 4993 | TextWire Embedding Generation | Personal Agent | `telegraph-text` |
| [`textwire-entity-extraction`](miners/textwire-entity-extraction) | 4994 | TextWire Entity Extraction | Asset Management | `telegraph-text` |
| [`textwire-grammar-spell-check`](miners/textwire-grammar-spell-check) | 4995 | TextWire Grammar and Spell Check | Personal Agent | `telegraph-text` |
| [`textwire-keyword-extraction`](miners/textwire-keyword-extraction) | 4996 | TextWire Keyword Extraction | Personal Agent | `telegraph-text` |
| [`textwire-plagiarism-detection`](miners/textwire-plagiarism-detection) | 4997 | Passage source tracing | Consumer Platform | `telegraph-answers` |
| [`textwire-question-answering`](miners/textwire-question-answering) | 4998 | TextWire Question Answering | Autonomous Systems, Consumer Platform | `telegraph-text` |
| [`textwire-semantic-similarity`](miners/textwire-semantic-similarity) | 4999 | TextWire Semantic Similarity | Legal | `telegraph-text` |
| [`textwire-text-summarization`](miners/textwire-text-summarization) | 5000 | Faithful text and topic summaries | Conflict Intelligence, Legal | `telegraph-answers` |
| [`tradewire-commerce-purchase-verify`](miners/tradewire-commerce-purchase-verify) | 4489 | TradeWire Commerce Purchase Verify | Consumer Automation | `telegraph-trade` |
| [`tradewire-event-outcome-resolution`](miners/tradewire-event-outcome-resolution) | 4490 | Event outcome resolution | Asset Management, Conflict Intelligence | `telegraph-answers` |
| [`tradewire-invoice-ledger-reconcile`](miners/tradewire-invoice-ledger-reconcile) | 4491 | TradeWire Invoice Ledger Reconcile | Stablecoin | `telegraph-trade` |
| [`tradewire-payment-method-verify`](miners/tradewire-payment-method-verify) | 4492 | TradeWire Payment Method Verify | Stablecoin | `telegraph-trade` |
| [`tradewire-purchase-order-verify`](miners/tradewire-purchase-order-verify) | 4493 | Purchase order and supplier match | Personal Agent | `telegraph-answers` |
| [`tradewire-social-bot-detection`](miners/tradewire-social-bot-detection) | 4494 | TradeWire Social Bot Detection | Conflict Intelligence, Consumer Platform | `telegraph-trade` |
| [`travelwire-travel-disruption`](miners/travelwire-travel-disruption) | 4459 | TravelWire Travel Disruption | Consumer Automation, Resources and Agriculture | `telegraph-travel` |
| [`tripwire-fare-rule-verify`](miners/tripwire-fare-rule-verify) | 4460 | Airline fare rules | Consumer Automation | `telegraph-answers` |
| [`tripwire-return-policy-verify`](miners/tripwire-return-policy-verify) | 4461 | TripWire Return Policy Verify | Consumer Automation | `telegraph-trip` |
| [`tripwire-transit-lock`](miners/tripwire-transit-lock) | 4462 | TripWire Transit Lock Verify | Consumer Automation | `telegraph-trip` |
| [`trustwire-ai-text-detection`](miners/trustwire-ai-text-detection) | 4989 | TrustWire AI Text Detection | Personal Agent | `telegraph-trust` |
| [`trustwire-content-moderation`](miners/trustwire-content-moderation) | 4414 | TrustWire Content Moderation | Consumer Platform | `telegraph-trust` |
| [`trustwire-content-verification`](miners/trustwire-content-verification) | 4988 | TrustWire Content Verification | Consumer Platform | `telegraph-trust` |
| [`trustwire-text-authenticity`](miners/trustwire-text-authenticity) | 4990 | TrustWire Text Authenticity Check | Consumer Platform | `telegraph-trust` |
| [`truth-validator-chainsafe`](miners/truth-validator-chainsafe) | 6056 | ChainSafe Lodestar Ethereum finalized validator effective ba | Asset Management, Mining and Power | `lodestar-mainnet` |
| [`truth-validator-publicnode`](miners/truth-validator-publicnode) | 6057 | PublicNode Ethereum finalized validator effective balance | Asset Management, Mining and Power | `ethereum-beacon-api` |
| [`verifywire-asset-reserve`](miners/verifywire-asset-reserve) | 5936 | VerifyWire Asset Reserve Attestation | Asset Management, Exchange | `telegraph-verify` |
| [`verifywire-cross-chain-state`](miners/verifywire-cross-chain-state) | 4430 | VerifyWire Cross Chain State Verify | Conflict Intelligence, Exchange | `telegraph-verify` |
| [`verifywire-crypto-transfer`](miners/verifywire-crypto-transfer) | 4431 | VerifyWire Crypto Transfer Verify | Asset Management, Consumer Automation | `telegraph-verify` |
| [`verifywire-crypto-yield-rate`](miners/verifywire-crypto-yield-rate) | 4432 | VerifyWire Crypto Yield Rate | Asset Management, Stablecoin | `telegraph-verify` |
| [`verifywire-fx-now`](miners/verifywire-fx-now) | 4433 | VerifyWire FX Now | Stablecoin | `telegraph-verify` |
| [`verifywire-liquidity-depth`](miners/verifywire-liquidity-depth) | 4434 | VerifyWire Liquidity Depth | Asset Management, Exchange | `telegraph-verify` |
| [`verifywire-onchain-metric`](miners/verifywire-onchain-metric) | 4435 | VerifyWire Onchain Metric Verify | Asset Management, Exchange | `telegraph-verify` |
| [`verifywire-token-total-supply`](miners/verifywire-token-total-supply) | 5937 | VerifyWire Token Total Supply | Asset Management, Exchange | `telegraph-verify` |
| [`verifywire-validator-performance`](miners/verifywire-validator-performance) | 5938 | VerifyWire Validator Performance Verify | Asset Management, Mining and Power | `telegraph-verify` |
| [`verifywire-wash-trading`](miners/verifywire-wash-trading) | 4438 | VerifyWire Wash Trading Detection | Asset Management, Exchange | `telegraph-verify` |
| [`vesselwire-vessel-telemetry-verify`](miners/vesselwire-vessel-telemetry-verify) | 4463 | Vessel identity and AIS position | Commodities, Conflict Intelligence | `telegraph-answers` |
| [`visionwire-image-captioning`](miners/visionwire-image-captioning) | 4439 | Image captions and alt text | Autonomous Systems, Conflict Intelligence | `telegraph-answers` |
| [`visionwire-kyc-liveness`](miners/visionwire-kyc-liveness) | 4440 | VisionWire KYC Biometric Liveness | Personal Agent | `telegraph-vision` |
| [`visionwire-media-forensic`](miners/visionwire-media-forensic) | 4977 | VisionWire Media Forensic Verify | Conflict Intelligence, Consumer Platform | `telegraph-vision` |
| [`visionwire-satellite-imagery`](miners/visionwire-satellite-imagery) | 4442 | VisionWire Satellite Imagery Analysis | Autonomous Systems, Conflict Intelligence | `telegraph-vision` |
| [`who-health-statistics-research`](miners/who-health-statistics-research) | 6373 | WHO health statistics answers | Model Economy | `telegraph-answers-p2` |
| [`wikidata-company-profile`](miners/wikidata-company-profile) | 6371 | Company identity from SEC EDGAR, GLEIF and Wikidata | Institutional Markets, Personal Agent | `telegraph-answers-p2` |
| [`wikipedia-fact-check`](miners/wikipedia-fact-check) | 6367 | Fact check against Wikipedia | Asset Management, Conflict Intelligence | `telegraph-answers-p2` |
| [`wikipedia-question-answering`](miners/wikipedia-question-answering) | 6369 | Question answering from Wikipedia | Autonomous Systems, Consumer Platform | `telegraph-answers-p2` |
| [`zk-agentatlas`](miners/zk-agentatlas) | 5198 | AgentAtlas First-Party Agent Documentation | Personal Agent | `telegraph-s2-agentatlas` |
| [`zk-agentgraph`](miners/zk-agentgraph) | 5201 | AgentGraph Source-Backed Agent Behavior | Personal Agent | `telegraph-s2-agentgraph` |
| [`zk-agentref`](miners/zk-agentref) | 5193 | AgentRef Sourced Agent Behavior | Personal Agent | `telegraph-s2-agentref` |
| [`zk-airtemp`](miners/zk-airtemp) | 5057 | SkyWire Observed Air Temperature | Resources and Agriculture | `telegraph-sky` |
| [`zk-apih`](miners/zk-apih) | 5114 | GuardWire Source-Backed API Health | Model Economy | `telegraph-guard` |
| [`zk-apih-npm`](miners/zk-apih-npm) | 5124 | GuardWire Public API Health | Model Economy | `telegraph-guard` |
| [`zk-apihealth`](miners/zk-apihealth) | 5115 | GuardWire Public API Health | Model Economy | `telegraph-guard` |
| [`zk-aqi-observed`](miners/zk-aqi-observed) | 5192 | MetricWire Observed Particulate AQI | Resources and Agriculture | `telegraph-metric` |
| [`zk-aqi-psi`](miners/zk-aqi-psi) | 5215 | MetricWire Observed Particulate AQI and Singapore PSI | Resources and Agriculture | `telegraph-metric` |
| [`zk-astsec`](miners/zk-astsec) | 5154 | ASTSec Published JavaScript Security Rules | Exchange, Model Economy | `telegraph-s2-astsec` |
| [`zk-audioasr`](miners/zk-audioasr) | 6045 | AudioWire Speech to Text V2 | Personal Agent | `telegraph-audio` |
| [`zk-audiotts`](miners/zk-audiotts) | 4945 | AudioWire Text to Speech V2 | Personal Agent | `telegraph-audio` |
| [`zk-beacon-balance`](miners/zk-beacon-balance) | 6033 | VerifyWire Independently Verified Beacon Balance | Asset Management, Mining and Power | `telegraph-verify` |
| [`zk-bge-embed`](miners/zk-bge-embed) | 5036 | ZK BGE Short-Passage Embeddings | Personal Agent | `telegraph-text` |
| [`zk-bge-live`](miners/zk-bge-live) | 5038 | ZK BGE Live Short-Passage Embeddings | Personal Agent | `telegraph-text` |
| [`zk-bge-mixed`](miners/zk-bge-mixed) | 5080 | ZK Mixed-Prose BGE Embeddings | Personal Agent | `telegraph-text` |
| [`zk-bge-tokens`](miners/zk-bge-tokens) | 5069 | ZK Token-Bounded BGE Embeddings | Personal Agent | `telegraph-text` |
| [`zk-byte-forensic`](miners/zk-byte-forensic) | 5088 | Verified Media Byte Evidence | Conflict Intelligence, Consumer Platform | `telegraph-vision` |
| [`zk-cadbank`](miners/zk-cadbank) | 6047 | VerifyWire CAD Daily Benchmark | Stablecoin | `telegraph-verify` |
| [`zk-cadref`](miners/zk-cadref) | 6058 | VerifyWire ECB CAD Reference | Stablecoin | `telegraph-verify` |
| [`zk-caisodam`](miners/zk-caisodam) | 5238 | ZK CAISO Day-Ahead Hub Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-caisodamplus`](miners/zk-caisodamplus) | 6094 | ZK CAISO Day-Ahead Hub Prices Plus | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-caption-epic`](miners/zk-caption-epic) | 4897 | Verified Published Image Captions | Autonomous Systems, Conflict Intelligence | `telegraph-vision` |
| [`zk-carr`](miners/zk-carr) | 5234 | ZK Chunghwa Post Domestic Express Coverage | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-address`](miners/zk-carr-address) | 5245 | ZK Chunghwa Post Address Coverage | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-au`](miners/zk-carr-au) | 6109 | ZK Australia Post Corroborated Letter Network | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-finite`](miners/zk-carr-finite) | 6105 | ZK Chunghwa Post Literal Coverage | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-lanes`](miners/zk-carr-lanes) | 6099 | ZK Chunghwa Post Precise Area Coverage | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-limits`](miners/zk-carr-limits) | 5265 | ZK Chunghwa Post Coverage and Shipment Exclusions | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-locality`](miners/zk-carr-locality) | 5253 | ZK Chunghwa Post Locality Coverage | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-network`](miners/zk-carr-network) | 6106 | ZK Source-Verified Postal Networks | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-place`](miners/zk-carr-place) | 5278 | ZK Australia Post Exact Locality Letter Network | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-plus`](miners/zk-carr-plus) | 5242 | ZK Chunghwa Post Coverage Plus | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-postal`](miners/zk-carr-postal) | 6107 | ZK Sourced Postal Networks | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-rules`](miners/zk-carr-rules) | 5260 | ZK Chunghwa Post Domestic and International Coverage | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-scope`](miners/zk-carr-scope) | 6095 | ZK Chunghwa Post Published Coverage | Personal Agent | `telegraph-s2-carr` |
| [`zk-chainproof`](miners/zk-chainproof) | 5051 | ChainWire Cross-Checked Transaction Lookup | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-chainview`](miners/zk-chainview) | 5091 | ChainWire Canonical Transaction Lookup | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-cincypay`](miners/zk-cincypay) | 5235 | CincyPay Public Purchase Payment Verification | Consumer Automation | `telegraph-s2-cincypay` |
| [`zk-cloud-k8s`](miners/zk-cloud-k8s) | 6061 | ZK Cloud Usage and Kubernetes Quantities | Mining and Power, Personal Agent | `telegraph-tele` |
| [`zk-code-ci`](miners/zk-code-ci) | 6054 | Code Evidence CI | Model Economy, Web3 Native and DeFi | `telegraph-s2-code-evidence` |
| [`zk-code-deps`](miners/zk-code-deps) | 6053 | Code Evidence Dependency Review | Exchange, Model Economy | `telegraph-s2-code-evidence` |
| [`zk-codereview`](miners/zk-codereview) | 5035 | CodeWire Code Review Request Contract | Exchange, Model Economy | `telegraph-code` |
| [`zk-commonsforensic`](miners/zk-commonsforensic) | 5217 | Commons Forensic, Exact-Byte Publisher Edit Records | Conflict Intelligence, Consumer Platform | `telegraph-s2-commonsforensic` |
| [`zk-contract-spans`](miners/zk-contract-spans) | 4899 | ZK Contract Literal Evidence Index | Asset Management, Consumer Automation | `telegraph-fact` |
| [`zk-corp-atlas`](miners/zk-corp-atlas) | 5191 | ZK Corporate Atlas, Live Registry Identity and Status | Asset Management, Commodities | `telegraph-s2-corp-atlas` |
| [`zk-corp-reg`](miners/zk-corp-reg) | 5058 | ZK Corporate Registry, Exact Identity and Status | Asset Management, Commodities | `telegraph-data` |
| [`zk-cvcanon8`](miners/zk-cvcanon8) | 4949 | ZK Canonical Source Record Verification | Consumer Platform | `telegraph-fact` |
| [`zk-cve-triage`](miners/zk-cve-triage) | 6034 | CodeWire Source-Backed CVE Triage | Model Economy, Web3 Native and DeFi | `telegraph-code` |
| [`zk-cvrecords`](miners/zk-cvrecords) | 4907 | ZK Source Record Verification | Consumer Platform | `telegraph-fact` |
| [`zk-cvsource11`](miners/zk-cvsource11) | 5031 | TrustWire Public Source Verification | Consumer Platform | `telegraph-trust` |
| [`zk-cvss`](miners/zk-cvss) | 5021 | SecWire Source-Verified CVSS v3 | Model Economy | `telegraph-sec` |
| [`zk-dc-archive`](miners/zk-dc-archive) | 6031 | ZK Datacenter Historical Measurement Archive | Autonomous Systems, Mining and Power | `telegraph-tele` |
| [`zk-doccopy`](miners/zk-doccopy) | 5087 | ZK Exact Public Document Copy Verification | Autonomous Systems, Commodities | `telegraph-fact` |
| [`zk-docgraph`](miners/zk-docgraph) | 5230 | ZK DocGraph PDF and Structured Document Extraction | Legal, Personal Agent | `telegraph-s2-docgraph` |
| [`zk-docproof`](miners/zk-docproof) | 5079 | FactWire Public Document Provenance | Autonomous Systems, Commodities | `telegraph-fact` |
| [`zk-docref3`](miners/zk-docref3) | 5081 | ZK Public Document Provenance | Autonomous Systems, Commodities | `telegraph-fact` |
| [`zk-docref4`](miners/zk-docref4) | 5084 | ZK Public Document Provenance V4 | Autonomous Systems, Commodities | `telegraph-fact` |
| [`zk-draftfast`](miners/zk-draftfast) | 5276 | DraftFast source-faithful writing | Personal Agent | `telegraph-s2-drafttext` |
| [`zk-drafttext`](miners/zk-drafttext) | 4871 | DraftText source-faithful writing | Personal Agent | `telegraph-s2-drafttext` |
| [`zk-email-dns`](miners/zk-email-dns) | 5097 | GuardWire Canonical Email DNS | Model Economy | `telegraph-guard` |
| [`zk-eqref`](miners/zk-eqref) | 5075 | ZK Equity Oracle Reference | Asset Management | `telegraph-fin` |
| [`zk-eur-canonical`](miners/zk-eur-canonical) | 5082 | VerifyWire EUR Canonical ECB Reference | Stablecoin | `telegraph-verify` |
| [`zk-event-classify`](miners/zk-event-classify) | 4953 | ZK Source-Checked Event Results | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`zk-event-final-g52`](miners/zk-event-final-g52) | 5181 | ZK Source-Verified Event Outcome | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`zk-event-id-g75`](miners/zk-event-id-g75) | 6097 | ZK Source-Checked Event Identity | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`zk-event-macro`](miners/zk-event-macro) | 5023 | ZK Source-Checked Event and Fed Outcomes | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`zk-event-oracle`](miners/zk-event-oracle) | 4916 | ZK Event Outcome Oracle | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`zk-event-sets-g53`](miners/zk-event-sets-g53) | 5182 | ZK Source-Verified Event and Set Outcomes | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`zk-execroute`](miners/zk-execroute) | 5012 | ZK Ethereum Execution Route | Web3 Native and DeFi | `telegraph-s2-execroute` |
| [`zk-extract-g4`](miners/zk-extract-g4) | 4960 | Content and citation field extraction | Legal, Personal Agent | `telegraph-answers` |
| [`zk-extract-sum`](miners/zk-extract-sum) | 5030 | Source-Extractive Summarization | Conflict Intelligence, Legal | `telegraph-text` |
| [`zk-fare-clause`](miners/zk-fare-clause) | 6069 | ZK Fare Clause Verification | Consumer Automation | `telegraph-trip` |
| [`zk-fare-context`](miners/zk-fare-context) | 6067 | ZK Scoped Fare Verification | Consumer Automation | `telegraph-trip` |
| [`zk-fare-rules`](miners/zk-fare-rules) | 6068 | ZK Source-backed Fare Rules | Consumer Automation | `telegraph-trip` |
| [`zk-filing`](miners/zk-filing) | 4867 | Filing Window | Asset Management, Institutional Markets | `telegraph-s2-filing` |
| [`zk-finseries`](miners/zk-finseries) | 5131 | FinWire Official Financial Series | Institutional Markets, Mining and Power | `telegraph-fin` |
| [`zk-fr-net`](miners/zk-fr-net) | 6066 | IGN France Network Driving ETA | Autonomous Systems, Resources and Agriculture | `telegraph-s2-france-eta` |
| [`zk-france-eta`](miners/zk-france-eta) | 6024 | IGN France Driving ETA | Autonomous Systems, Resources and Agriculture | `telegraph-s2-france-eta` |
| [`zk-fraud-evidence`](miners/zk-fraud-evidence) | 4894 | RiskWire Sourced Fraud Evidence | Stablecoin | `telegraph-risk` |
| [`zk-friendsec`](miners/zk-friendsec) | 5178 | FriendSec Independent Composer Advisory Review | Exchange, Model Economy | `telegraph-s2-friendsec` |
| [`zk-fultonpay`](miners/zk-fultonpay) | 5229 | FultonPay Public Invoice Verification | Consumer Automation | `telegraph-s2-fultonpay` |
| [`zk-fx-sek`](miners/zk-fx-sek) | 6059 | VerifyWire Typed SEK Reference Rate | Stablecoin | `telegraph-verify` |
| [`zk-fxconvert`](miners/zk-fxconvert) | 5033 | ZK ECB Currency Convert | Stablecoin | `telegraph-s2-fxconvert` |
| [`zk-fxexact`](miners/zk-fxexact) | 5125 | ZK Exact ECB Currency Conversion | Stablecoin | `telegraph-fin` |
| [`zk-gameproof`](miners/zk-gameproof) | 5050 | SportWire Verified Historical Game Result | Web3 Native and DeFi | `telegraph-sport` |
| [`zk-gasfees`](miners/zk-gasfees) | 4902 | ZK GasWire Canonical Fee Snapshot | Stablecoin | `telegraph-gas` |
| [`zk-gh-uptime`](miners/zk-gh-uptime) | 6032 | GitHub Component Uptime Research Candidate | Consumer Automation, Mining and Power | `telegraph-ship` |
| [`zk-ghsapub`](miners/zk-ghsapub) | 5066 | Code and package security review | Exchange, Model Economy | `telegraph-answers` |
| [`zk-gridbounded`](miners/zk-gridbounded) | 6110 | ZK Bounded CAISO Day-Ahead Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-gridexact`](miners/zk-gridexact) | 6098 | ZK Exact CAISO Day-Ahead Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-gridprecise`](miners/zk-gridprecise) | 6108 | ZK Precise CAISO Day-Ahead Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-gridprice`](miners/zk-gridprice) | 6096 | ZK CAISO Exact Grid Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-gridreliable`](miners/zk-gridreliable) | 6103 | ZK Reliable CAISO Day-Ahead Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-gridresilient`](miners/zk-gridresilient) | 6112 | ZK Resilient CAISO Day-Ahead Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-gridshared`](miners/zk-gridshared) | 6111 | ZK Caller-Safe CAISO Day-Ahead Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-gridverified`](miners/zk-gridverified) | 6104 | ZK Corroborated CAISO Day-Ahead Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-ground-window`](miners/zk-ground-window) | 5022 | Source-Verified FedEx Ground Window | Consumer Automation, Consumer Platform | `telegraph-ship` |
| [`zk-hashprice`](miners/zk-hashprice) | 4859 | Bitcoin Block Hashprice | Mining and Power | `telegraph-s2-hashprice` |
| [`zk-holders-fresh`](miners/zk-holders-fresh) | 5098 | ChainWire Dated Holder Observations | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-holders-pro`](miners/zk-holders-pro) | 5065 | ChainWire Sourced Token Holders | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-hotel-direct`](miners/zk-hotel-direct) | 6082 | ZK Hotel Scoped Full-Stay Offers | Consumer Automation | `telegraph-s2-hotel-live` |
| [`zk-hotel-live`](miners/zk-hotel-live) | 6074 | ZK Hotel Live | Consumer Automation | `telegraph-s2-hotel-live` |
| [`zk-hotel-long`](miners/zk-hotel-long) | 6080 | ZK Hotel Full-Stay Quotes | Consumer Automation | `telegraph-s2-hotel-live` |
| [`zk-hotel-room`](miners/zk-hotel-room) | 6086 | ZK Hotel Bounded Direct Room Offers | Consumer Automation | `telegraph-s2-hotel-live` |
| [`zk-hp-proof`](miners/zk-hp-proof) | 5042 | Bitcoin Coinbase-Proven Hashprice | Mining and Power | `telegraph-metric` |
| [`zk-infobox`](miners/zk-infobox) | 5180 | Wikipedia Infobox Business Identity | Institutional Markets, Personal Agent | `telegraph-s2-infobox` |
| [`zk-invoice-exact`](miners/zk-invoice-exact) | 5214 | ZK Exact Invoice Reconciliation | Stablecoin | `telegraph-trade` |
| [`zk-iprep-general`](miners/zk-iprep-general) | 4913 | GuardWire IP Reputation General | Model Economy | `telegraph-guard` |
| [`zk-keyphrase`](miners/zk-keyphrase) | 5052 | ZK Source-Verified Keyphrases | Personal Agent | `telegraph-text` |
| [`zk-liq-verified`](miners/zk-liq-verified) | 5059 | VerifyWire Exact Pool Liquidity | Asset Management, Exchange | `telegraph-verify` |
| [`zk-llm-general`](miners/zk-llm-general) | 4880 | AssistWire General LLM Evaluation | Consumer Platform, Model Economy | `telegraph-assist` |
| [`zk-loan-official-v5`](miners/zk-loan-official-v5) | 5151 | ZK Official Published Loan Benchmarks | Conflict Intelligence, Institutional Markets | `telegraph-metric` |
| [`zk-loan-published`](miners/zk-loan-published) | 5041 | Published loan and benchmark interest rates | Conflict Intelligence, Institutional Markets | `telegraph-answers` |
| [`zk-loan-rates-v12`](miners/zk-loan-rates-v12) | 5219 | MetricWire Published Rate Instruments | Conflict Intelligence, Institutional Markets | `telegraph-metric` |
| [`zk-macro-wdi-v2`](miners/zk-macro-wdi-v2) | 5094 | ZK Macro WDI Observations | Asset Management, Commodities | `telegraph-metric` |
| [`zk-macro-year`](miners/zk-macro-year) | 5016 | ZK Macro Year, World Bank unemployment | Asset Management, Commodities | `telegraph-data` |
| [`zk-maple`](miners/zk-maple) | 5196 | Maple Canadian Sanctions Evidence | Commodities, Conflict Intelligence | `telegraph-s2-maple` |
| [`zk-media-auth`](miners/zk-media-auth) | 4873 | Media Evidence Authenticity | Consumer Platform | `telegraph-s2-media` |
| [`zk-media-forensic`](miners/zk-media-forensic) | 4870 | Media Evidence Forensic | Conflict Intelligence, Consumer Platform | `telegraph-s2-media` |
| [`zk-media-image`](miners/zk-media-image) | 4872 | Media Evidence Image | Consumer Platform | `telegraph-s2-media` |
| [`zk-media-origin`](miners/zk-media-origin) | 6062 | Media Origin and Signed Integrity | Consumer Platform | `telegraph-s2-media-origin` |
| [`zk-media-proof`](miners/zk-media-proof) | 6089 | Media Provenance Evidence and Integrity | Consumer Platform | `telegraph-s2-media-origin` |
| [`zk-media-record`](miners/zk-media-record) | 6063 | Media Record and Signed Integrity | Consumer Platform | `telegraph-s2-media-record` |
| [`zk-newsbrief`](miners/zk-newsbrief) | 4918 | ZK Licensed News Headlines | Personal Agent | `telegraph-news` |
| [`zk-newsbudget`](miners/zk-newsbudget) | 4963 | NewsWire Verified News Search | Personal Agent | `telegraph-news` |
| [`zk-ocm`](miners/zk-ocm) | 4903 | ZK Pinned Ethereum Balance | Asset Management, Exchange | `telegraph-verify` |
| [`zk-ocm-live`](miners/zk-ocm-live) | 5064 | ZK Live Pinned Ethereum Balance | Asset Management, Exchange | `telegraph-verify` |
| [`zk-ocma`](miners/zk-ocma) | 5211 | ZK Pinned Ethereum and Arbitrum Account Metrics | Asset Management, Exchange | `telegraph-verify` |
| [`zk-ocmn`](miners/zk-ocmn) | 5210 | ZK Authenticated Ethereum Account Metrics | Asset Management, Exchange | `telegraph-verify` |
| [`zk-ocmp`](miners/zk-ocmp) | 5183 | ZK Authenticated Pinned Ethereum Balance | Asset Management, Exchange | `telegraph-verify` |
| [`zk-openfixture`](miners/zk-openfixture) | 6085 | OpenFixture Historical Football Results | Web3 Native and DeFi | `telegraph-s2-openfixture` |
| [`zk-orbit-archive`](miners/zk-orbit-archive) | 4908 | VisionWire Archival Imagery Evidence | Autonomous Systems, Conflict Intelligence | `telegraph-vision` |
| [`zk-patchci`](miners/zk-patchci) | 5096 | Requested Public CI Evidence | Model Economy, Web3 Native and DeFi | `telegraph-code` |
| [`zk-patchproof`](miners/zk-patchproof) | 6028 | PatchProof, Exact-Commit Public CI Verification | Model Economy, Web3 Native and DeFi | `telegraph-s2-patchproof` |
| [`zk-pay-boundary`](miners/zk-pay-boundary) | 5053 | ZK Payment Method Boundaries | Stablecoin | `telegraph-trade` |
| [`zk-pegelsensor`](miners/zk-pegelsensor) | 6088 | ZK PEGELONLINE Sensor Observations | Autonomous Systems, Consumer Platform | `telegraph-s2-pegelsensor` |
| [`zk-po-public`](miners/zk-po-public) | 4935 | ZK Public Purchase Order Identity | Personal Agent | `telegraph-trade` |
| [`zk-policy-plus`](miners/zk-policy-plus) | 5029 | Source-verified Purism, Arduino, OLIMEX and Framework Return | Consumer Automation | `telegraph-trip` |
| [`zk-policy-seven`](miners/zk-policy-seven) | 5264 | Seven source-verified retailer return policies | Consumer Automation | `telegraph-trip` |
| [`zk-policy-src`](miners/zk-policy-src) | 4962 | Source-verified Purism and Arduino Return Policies | Consumer Automation | `telegraph-trip` |
| [`zk-provenance-media`](miners/zk-provenance-media) | 5095 | Verified Media Container and Embedded Provenance | Conflict Intelligence, Consumer Platform | `telegraph-vision` |
| [`zk-purchase-paid`](miners/zk-purchase-paid) | 5103 | TradeWire Public Invoice Purchase Verification | Consumer Automation | `telegraph-trade` |
| [`zk-purism-rma`](miners/zk-purism-rma) | 5007 | Purism Primary Return Policy Candidate | Consumer Automation | `telegraph-trip` |
| [`zk-pysec`](miners/zk-pysec) | 5128 | CodeWire Published Python API Warnings | Exchange, Model Economy | `telegraph-code` |
| [`zk-qa-claims`](miners/zk-qa-claims) | 5105 | ZK Structured Source QA | Autonomous Systems, Consumer Platform | `telegraph-text` |
| [`zk-qa-proof`](miners/zk-qa-proof) | 5039 | ZK Verbatim QA Proof Candidate | Autonomous Systems, Consumer Platform | `telegraph-text` |
| [`zk-qa-source`](miners/zk-qa-source) | 5028 | ZK Source-Excerpt QA Candidate | Autonomous Systems, Consumer Platform | `telegraph-text` |
| [`zk-quote-reuse`](miners/zk-quote-reuse) | 5054 | ZK Quotation-Aware Text Reuse | Consumer Platform | `telegraph-text` |
| [`zk-race-id`](miners/zk-race-id) | 6100 | ZK Source-Checked Race and Fixture Identity | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`zk-reg-window`](miners/zk-reg-window) | 6064 | Regulatory Publication Window | Asset Management, Institutional Markets | `telegraph-s2-filing` |
| [`zk-regr-ci`](miners/zk-regr-ci) | 6026 | ZK Public CI Regression Verifier | Model Economy | `telegraph-s2-regr-ci` |
| [`zk-regr-ci2`](miners/zk-regr-ci2) | 6039 | ZK Public CI Evidence Verifier | Model Economy | `telegraph-s2-regr-ci2` |
| [`zk-regr-ref`](miners/zk-regr-ref) | 6078 | CodeWire Public Change CI Evidence | Model Economy | `telegraph-code` |
| [`zk-regr-run`](miners/zk-regr-run) | 6075 | CodeWire Source-Bound CI Regression Evidence | Model Economy | `telegraph-code` |
| [`zk-reserve-por`](miners/zk-reserve-por) | 6029 | VerifyWire Pinned Reserve Attestation | Asset Management, Exchange | `telegraph-verify` |
| [`zk-reuse-align`](miners/zk-reuse-align) | 5045 | ZK Source-Grounded Text Reuse Alignment | Consumer Platform | `telegraph-text` |
| [`zk-reuse-multi`](miners/zk-reuse-multi) | 5070 | ZK Multi-Source Text Reuse | Consumer Platform | `telegraph-text` |
| [`zk-rfcproof`](miners/zk-rfcproof) | 5159 | RFCProof Text Provenance | Consumer Platform | `telegraph-s2-rfcproof` |
| [`zk-routeatom`](miners/zk-routeatom) | 5148 | RouteAtom Atomic Evidence Execution Plans | Web3 Native and DeFi | `telegraph-s2-routeatom` |
| [`zk-routebrief`](miners/zk-routebrief) | 5099 | RouteBrief Confirmed Ethereum Execution Decision | Web3 Native and DeFi | `telegraph-s2-routebrief` |
| [`zk-routebytes`](miners/zk-routebytes) | 5150 | RouteBytes Verified Execution Plans | Web3 Native and DeFi | `telegraph-s2-routebytes` |
| [`zk-routecheck`](miners/zk-routecheck) | 5005 | RouteCheck Independently Confirmed Ethereum Routing | Web3 Native and DeFi | `telegraph-s2-routecheck` |
| [`zk-routeclear`](miners/zk-routeclear) | 5228 | RouteClear Confirmed Execution Decisions | Web3 Native and DeFi | `telegraph-s2-routeclear` |
| [`zk-routecost`](miners/zk-routecost) | 5009 | RouteCost Verified Ethereum Execution Economics | Web3 Native and DeFi | `telegraph-s2-routecost` |
| [`zk-routefine`](miners/zk-routefine) | 5003 | RouteFine Verified Ethereum Routing | Web3 Native and DeFi | `telegraph-s2-routefine` |
| [`zk-routeflex`](miners/zk-routeflex) | 5227 | ETH to USDC execution route | Web3 Native and DeFi | `telegraph-answers` |
| [`zk-routegrid`](miners/zk-routegrid) | 5014 | RouteGrid Verified Ethereum Routing | Web3 Native and DeFi | `telegraph-s2-routegrid` |
| [`zk-routeguard`](miners/zk-routeguard) | 5004 | RouteGuard Verified Ethereum Routing | Web3 Native and DeFi | `telegraph-s2-routeguard` |
| [`zk-routehub`](miners/zk-routehub) | 5008 | RouteHub Verified Ethereum Routing | Web3 Native and DeFi | `telegraph-s2-routehub` |
| [`zk-routenative`](miners/zk-routenative) | 5006 | RouteNative Verified Ethereum Routing | Web3 Native and DeFi | `telegraph-s2-routenative` |
| [`zk-routepin`](miners/zk-routepin) | 5147 | RoutePin Hash-Pinned Ethereum Execution Plans | Web3 Native and DeFi | `telegraph-s2-routepin` |
| [`zk-routeplan`](miners/zk-routeplan) | 5145 | RoutePlan Confirmed Ethereum Swap Allocations | Web3 Native and DeFi | `telegraph-s2-routeplan` |
| [`zk-routeplus`](miners/zk-routeplus) | 5001 | RoutePlus Block-Pinned Ethereum Routing | Web3 Native and DeFi | `telegraph-s2-routeplus` |
| [`zk-routeproof`](miners/zk-routeproof) | 5013 | RouteProof Ethereum Pool Quotes | Web3 Native and DeFi | `telegraph-s2-routeproof` |
| [`zk-routewide`](miners/zk-routewide) | 5221 | RouteWide Confirmed Ethereum Execution Plans | Web3 Native and DeFi | `telegraph-s2-routewide` |
| [`zk-runpin`](miners/zk-runpin) | 6065 | Requested Attempt-Pinned CI Evidence | Model Economy, Web3 Native and DeFi | `telegraph-code` |
| [`zk-sanction`](miners/zk-sanction) | 5241 | ZK Official Sanctions Match | Commodities, Conflict Intelligence | `telegraph-s2-sanction` |
| [`zk-sanctions`](miners/zk-sanctions) | 4860 | Sanctions Name Evidence | Commodities, Conflict Intelligence | `telegraph-s2-sanctions` |
| [`zk-sanctionsglobal`](miners/zk-sanctionsglobal) | 5261 | ZK Official Sanctions Name Match | Commodities, Conflict Intelligence | `telegraph-s2-sanctionsplus` |
| [`zk-sanctionsliteral`](miners/zk-sanctionsliteral) | 5267 | ZK Official Sanctions Name Match | Commodities, Conflict Intelligence | `telegraph-s2-sanctionsplus` |
| [`zk-sanctionsplus`](miners/zk-sanctionsplus) | 5250 | ZK Official Sanctions Match | Commodities, Conflict Intelligence | `telegraph-s2-sanctionsplus` |
| [`zk-sanctionswide`](miners/zk-sanctionswide) | 5256 | ZK Official Sanctions Match | Commodities, Conflict Intelligence | `telegraph-s2-sanctionsplus` |
| [`zk-sanmatch`](miners/zk-sanmatch) | 5244 | ZK Official Sanctions Match | Commodities, Conflict Intelligence | `telegraph-s2-sanmatch` |
| [`zk-scholar`](miners/zk-scholar) | 4922 | ScholarWire Verified Academic Search | Personal Agent | `telegraph-scholar` |
| [`zk-scholar-bound`](miners/zk-scholar-bound) | 5126 | Research answers with sources | Model Economy | `telegraph-answers` |
| [`zk-scholar-counts`](miners/zk-scholar-counts) | 5116 | ZK Scholar Source-Scoped Research | Model Economy | `telegraph-scholar` |
| [`zk-scholar-links`](miners/zk-scholar-links) | 5127 | ZK Scholar Source-Scoped Research Links | Model Economy | `telegraph-scholar` |
| [`zk-scholar-metrics`](miners/zk-scholar-metrics) | 5117 | ScholarWire Source-Scoped Research | Model Economy | `telegraph-scholar` |
| [`zk-scholar-position`](miners/zk-scholar-position) | 5118 | ScholarWire Source-Grounded Research | Model Economy | `telegraph-scholar` |
| [`zk-scholar-refs`](miners/zk-scholar-refs) | 5119 | ScholarWire Source-Grounded Research | Model Economy | `telegraph-scholar` |
| [`zk-scholar-rq`](miners/zk-scholar-rq) | 4923 | ZK Scholar Research | Model Economy | `telegraph-scholar` |
| [`zk-scholar-rqg`](miners/zk-scholar-rqg) | 5020 | ScholarWire Canonical Research Query | Model Economy | `telegraph-scholar` |
| [`zk-scholarsyn`](miners/zk-scholarsyn) | 4911 | ScholarWire Source-Linked Research | Personal Agent | `telegraph-scholar` |
| [`zk-scoreproof`](miners/zk-scoreproof) | 6101 | SportWire Verified Scores | Web3 Native and DeFi | `telegraph-sport` |
| [`zk-secaudit`](miners/zk-secaudit) | 4876 | SecAudit exact-version security review | Exchange, Model Economy | `telegraph-s2-secaudit` |
| [`zk-secpub`](miners/zk-secpub) | 5060 | CodeWire Published Advisory Review | Exchange, Model Economy | `telegraph-code` |
| [`zk-sek-verified`](miners/zk-sek-verified) | 6060 | VerifyWire Verified SEK Reference | Stablecoin | `telegraph-verify` |
| [`zk-sensor-coastal`](miners/zk-sensor-coastal) | 6040 | ZK Publisher-backed Coastal and Sensor Observations | Autonomous Systems, Consumer Platform | `telegraph-tele` |
| [`zk-sensor-observations`](miners/zk-sensor-observations) | 6052 | ZK Publisher-backed Sensor Observations | Autonomous Systems, Consumer Platform | `telegraph-tele` |
| [`zk-shelf-record`](miners/zk-shelf-record) | 6077 | MetricWire Source-Linked Shelf Observations | Consumer Automation, Consumer Platform | `telegraph-metric` |
| [`zk-ship-risk-general`](miners/zk-ship-risk-general) | 5274 | ShipWire General Shipment Delay Evidence | Resources and Agriculture | `telegraph-ship` |
| [`zk-ship-window`](miners/zk-ship-window) | 5056 | Source-Verified US Delivery Windows | Consumer Automation, Consumer Platform | `telegraph-ship` |
| [`zk-shipask`](miners/zk-shipask) | 6102 | ZK Source-Verified Shipping Questions | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-shipatlas`](miners/zk-shipatlas) | 4964 | ZK Source-Verified Prepaid Shipping Atlas | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-shipclock`](miners/zk-shipclock) | 5187 | ZK Calendar-Day Prepaid Shipping Quotes | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-shipglobe`](miners/zk-shipglobe) | 5247 | ZK Source-Verified Expanded Prepaid Shipping Atlas | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-shipmass`](miners/zk-shipmass) | 5205 | ZK Precision-Preserving Prepaid Shipping Quotes | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-shipreturn`](miners/zk-shipreturn) | 5220 | ZK Guadeloupe and Martinique Prepaid Return Shipping | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-shiptariff`](miners/zk-shiptariff) | 4898 | ZK La Poste Prepaid Shipping Tariffs | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-shipwide`](miners/zk-shipwide) | 4942 | ZK La Poste Expanded Prepaid Tariffs | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-sky-forecast2`](miners/zk-sky-forecast2) | 6046 | SkyWire Source Window Forecast | Resources and Agriculture | `telegraph-sky` |
| [`zk-sky-storm`](miners/zk-sky-storm) | 4912 | SkyWire Sourced Storm Screening | Resources and Agriculture | `telegraph-sky` |
| [`zk-sky-temp`](miners/zk-sky-temp) | 6036 | SkyWire Source-Mapped Temperature | Resources and Agriculture | `telegraph-sky` |
| [`zk-sla-days`](miners/zk-sla-days) | 5026 | Public Homepage Availability, Bounded Day Windows | Consumer Automation, Mining and Power | `telegraph-ship` |
| [`zk-sla-elapsed`](miners/zk-sla-elapsed) | 5240 | Source-Verified Whole-Day Availability Durations | Consumer Automation, Mining and Power | `telegraph-ship` |
| [`zk-sla-http`](miners/zk-sla-http) | 5243 | Exact Public HTTP Monitoring Availability | Consumer Automation, Mining and Power | `telegraph-ship` |
| [`zk-source-occurrence`](miners/zk-source-occurrence) | 5172 | ZK Published Source Occurrence | Consumer Platform | `telegraph-text` |
| [`zk-sourceatlas`](miners/zk-sourceatlas) | 5161 | Wikipedia and NASA Public Source Discovery | Asset Management, Commodities | `telegraph-s2-websources` |
| [`zk-storm-prose`](miners/zk-storm-prose) | 5207 | SkyWire Sourced Storm Evidence | Resources and Agriculture | `telegraph-sky` |
| [`zk-sts-cal`](miners/zk-sts-cal) | 5068 | ZK Short-Sentence STS Calibration | Legal | `telegraph-text` |
| [`zk-supply-guard`](miners/zk-supply-guard) | 4955 | VerifyWire Pinned Token Supply | Asset Management, Exchange | `telegraph-verify` |
| [`zk-taskexec3`](miners/zk-taskexec3) | 6027 | ZK Source Task Executor | Personal Agent | `telegraph-task` |
| [`zk-taskq-fields`](miners/zk-taskq-fields) | 4877 | Task Quality Field Preservation | Autonomous Systems, Mining and Power | `telegraph-assist` |
| [`zk-textproof`](miners/zk-textproof) | 5156 | TextProof Published-Text Provenance | Consumer Platform | `telegraph-s2-textproof` |
| [`zk-threat-reports`](miners/zk-threat-reports) | 5155 | DataWire Cited Threat Indicators | Model Economy | `telegraph-data` |
| [`zk-threat-verdict`](miners/zk-threat-verdict) | 5157 | DataWire Source-Backed Threat Verdicts | Model Economy | `telegraph-data` |
| [`zk-ticket-curl-g4`](miners/zk-ticket-curl-g4) | 4966 | Licensed curl Ticket Guidance | Consumer Automation | `telegraph-assist` |
| [`zk-ticket-grounded-g6`](miners/zk-ticket-grounded-g6) | 5034 | Source-only curl Ticket Resolution | Consumer Automation | `telegraph-assist` |
| [`zk-ticket-source-g7`](miners/zk-ticket-source-g7) | 5063 | Audited Source-only curl Ticket Guidance | Consumer Automation | `telegraph-assist` |
| [`zk-transit-evidence`](miners/zk-transit-evidence) | 5224 | ZK Transit Evidence | Consumer Automation | `telegraph-trip` |
| [`zk-travel-events`](miners/zk-travel-events) | 6093 | FAA Operational Airport Events | Consumer Automation, Resources and Agriculture | `telegraph-s2-travel-events` |
| [`zk-travel-nas`](miners/zk-travel-nas) | 5044 | FAA Travel Status with Typed Mapping | Consumer Automation, Resources and Agriculture | `telegraph-travel` |
| [`zk-trustrev`](miners/zk-trustrev) | 5200 | TrustWire Documented Text Evidence | Consumer Platform | `telegraph-trust` |
| [`zk-txbrief`](miners/zk-txbrief) | 5216 | ChainWire Canonical Transaction Lookup | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-txcontext`](miners/zk-txcontext) | 5111 | ChainWire Context-Preserving Transaction Lookup | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-txread`](miners/zk-txread) | 5190 | ChainWire Verified Transaction Read | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-uk-filings`](miners/zk-uk-filings) | 6076 | UK-enabled Regulatory Filing Window | Asset Management, Institutional Markets | `telegraph-s2-filing` |
| [`zk-upptime`](miners/zk-upptime) | 4951 | Upptime Public HTTP Availability | Consumer Automation, Mining and Power | `telegraph-ship` |
| [`zk-uptime-evidence`](miners/zk-uptime-evidence) | 5270 | HTTP availability probe | Consumer Automation, Mining and Power | `telegraph-answers` |
| [`zk-url-guard`](miners/zk-url-guard) | 4900 | GuardWire Source-Backed URL Safety | Consumer Automation, Consumer Platform | `telegraph-guard` |
| [`zk-url-proof`](miners/zk-url-proof) | 5032 | ZK Source-Grounded URL Verdict | Model Economy | `telegraph-net` |
| [`zk-usd-price`](miners/zk-usd-price) | 4914 | ZK USD Spot Price | Web3 Native and DeFi | `telegraph-fin` |
| [`zk-vat-nofi`](miners/zk-vat-nofi) | 6042 | DataWire Norway and Finland Domestic VAT Registry | Personal Agent | `telegraph-data` |
| [`zk-vat-pl`](miners/zk-vat-pl) | 6072 | DataWire Polish Domestic VAT Register | Personal Agent | `telegraph-data` |
| [`zk-vat-syntax`](miners/zk-vat-syntax) | 6090 | DataWire Domestic VAT Registries and German Syntax Rejection | Personal Agent | `telegraph-data` |
| [`zk-vendor-reg-47`](miners/zk-vendor-reg-47) | 6081 | ZK Public Vendor Registration | Personal Agent | `telegraph-data` |
| [`zk-vessel-area`](miners/zk-vessel-area) | 5160 | VesselWire Bounded AIS Area Reports | Commodities, Conflict Intelligence | `telegraph-vessel` |
| [`zk-vessel-v2`](miners/zk-vessel-v2) | 5047 | VesselWire Source-Reported AIS v2 | Commodities, Conflict Intelligence | `telegraph-vessel` |
| [`zk-vessel-verbatim`](miners/zk-vessel-verbatim) | 5206 | VesselWire Verbatim AIS Reports | Commodities, Conflict Intelligence | `telegraph-vessel` |
| [`zk-wallet`](miners/zk-wallet) | 5048 | ChainWire Verified Wallet Balance | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-wash-evidence`](miners/zk-wash-evidence) | 4925 | ZK Wash Trading Evidence | Asset Management, Exchange | `telegraph-verify` |
| [`zk-websources`](miners/zk-websources) | 4874 | Revision-linked Wikipedia Source Search | Asset Management, Commodities | `telegraph-s2-websources` |
| [`zk-wh-ledger`](miners/zk-wh-ledger) | 6083 | ZK Municipal Warehouse Ledger | Autonomous Systems | `telegraph-s2-wh-stock` |
| [`zk-wh-proof`](miners/zk-wh-proof) | 6084 | ZK Source-Verified Warehouse Inventory | Autonomous Systems | `telegraph-s2-wh-stock` |
| [`zk-wh-stock`](miners/zk-wh-stock) | 6041 | ZK Mesa Warehouse Stock | Autonomous Systems | `telegraph-s2-wh-stock` |
| [`zk-wikibot-eight`](miners/zk-wikibot-eight) | 6030 | ZK Wiki Registered Automation, Eight Projects | Conflict Intelligence, Consumer Platform | `telegraph-trade` |
| [`zk-wikibot-global`](miners/zk-wikibot-global) | 6055 | ZK Wiki Local and Linked Global Bot Declarations | Conflict Intelligence, Consumer Platform | `telegraph-trade` |
| [`zk-window-intl`](miners/zk-window-intl) | 5074 | Cross-Checked Domestic and International Delivery Windows | Consumer Automation, Consumer Platform | `telegraph-ship` |
| [`zk-window-saver`](miners/zk-window-saver) | 5107 | ZK Source-Checked Delivery Service Windows | Consumer Automation, Consumer Platform | `telegraph-ship` |
| [`zk-wxobs`](miners/zk-wxobs) | 4929 | Recorded weather and forecast verification | Autonomous Systems, Commodities | `telegraph-answers` |
| [`zk-wxrecord`](miners/zk-wxrecord) | 5213 | SkyWire Original Recorded Weather | Autonomous Systems, Commodities | `telegraph-sky` |
| [`zk-xfer-bnb`](miners/zk-xfer-bnb) | 5077 | VerifyWire Named BNB Smart Chain Transfer Verification | Asset Management, Consumer Automation | `telegraph-verify` |
| [`zk-xfer-verified`](miners/zk-xfer-verified) | 5040 | VerifyWire Corroborated Transfer Verification | Asset Management, Consumer Automation | `telegraph-verify` |
| [`zk-xstate-general`](miners/zk-xstate-general) | 5153 | VerifyWire Cross-Chain State Observations | Conflict Intelligence, Exchange | `telegraph-verify` |
| [`zk-xstate-ledger`](miners/zk-xstate-ledger) | 5167 | VerifyWire Cross-Chain Ledger Verification | Conflict Intelligence, Exchange | `telegraph-verify` |
| [`zk-yield-core`](miners/zk-yield-core) | 5055 | VerifyWire Verified Lending Yield | Asset Management, Stablecoin | `telegraph-verify` |
| [`zk-yield-six`](miners/zk-yield-six) | 5169 | VerifyWire Six-Network Contract Yield | Asset Management, Stablecoin | `telegraph-verify` |
| [`zkasuran-s2-baltic-port-anchorage`](miners/zkasuran-s2-baltic-port-anchorage) | 6189 | Baltic Port Anchorage Watch | Commodities, Conflict Intelligence | `telegraph-vessel` |
| [`zkasuran-s2-chat`](miners/zkasuran-s2-chat) | 6133 | General assistant replies | Personal Agent | `telegraph-answers` |
| [`zkasuran-s2-deepfake`](miners/zkasuran-s2-deepfake) | 6138 | Media Visual Assessment | Consumer Platform | `telegraph-vision` |
| [`zkasuran-s2-digital-stock`](miners/zkasuran-s2-digital-stock) | 6132 | Digital Allocation Stock | Consumer Automation, Consumer Platform | `telegraph-s2-hashprice` |
| [`zkasuran-s2-parcel-status`](miners/zkasuran-s2-parcel-status) | 6190 | Carrier Parcel Status | Asset Management, Stablecoin | `telegraph-vessel` |
| [`zkasuran-s2-video-check`](miners/zkasuran-s2-video-check) | 6139 | Short Video Visual Assessment | Consumer Platform | `telegraph-vision` |
| [`zkasuran-s2-x-search`](miners/zkasuran-s2-x-search) | 6140 | Public X Post ID Discovery | Personal Agent | `telegraph-vision` |

Licensed under Apache-2.0.
