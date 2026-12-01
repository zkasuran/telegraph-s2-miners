# Telegraph Season II, Miners: 400 registered miners, their descriptors and Worker code

Season II of the Telegraph hackathon, track Miners. One wallet (`0x8b22...5287`) registered 400 miners on the Telegraph devnode (Ethereum Sepolia testnet). Solo entry by zkasuran. The same entry also holds the Evaluators track ([telegraph-s2-scorers](https://github.com/zkasuran/telegraph-s2-scorers)) and the Apps track ([paydate](https://github.com/zkasuran/paydate)).

## What is here

- `miners/<slug>/`: one folder per miner. `descriptor.yaml` is the node's record of the miner. `README.md` says what it does, gives a sample request and lists the evidence.
- `workers/<worker>/`: the bundled code of the 89 Cloudflare Workers that serve 396 of the miners. `worker.json` lists the binding names only, never a value.
- `DEMO.md`: real calls with real answers, captured live. This is the written equivalent of a screen recording.
- `fix/`: what the node's disqualification rule did to us and what was changed, with the transactions.
- `submission/`: the exact payloads sent to the submission form.

## How to check a miner

1. Open `miners/<slug>/README.md` and run the `curl` line. No key or account is needed.
2. Compare the answer with `descriptor.yaml`.
3. Open https://devnode.telegraphprotocol.com/api/miners and find the slug to see the node's registration, intent, epoch, rank and score.

## Honest status (2026-12-01)

- All 400 miners are registered on a testnet. No production or paying-customer claim is made.
- On 2026-11-30 the node had disqualified 170 of our 402 miner-intent pairs, because any reply that is not HTTP 2xx counts as no answer and our miners refused with HTTP errors. The cause, the fix (an answer shape that sends refusals as HTTP 200, longer RPC timers for the route miners, 169 requalification transactions) and the numbers are in [fix/](fix/README.md). One pair, `preflight-ssl-verification`, cannot be restored because its host disabled the deployment.
- 393 of 400 miners have been scored by the node. Seven have not been scored yet (FX and vendor-verification miners registered on 17 and 18 November).
- Nine miners have a known issue, written in their own README: six sanctions miners wait for a data rebuild (their refusal is now an HTTP 200 `unavailable` answer), one Vercel deployment is disabled by its host, one registered path was not routed (fixed on 2026-12-01) and one calls the NVD API without a key.
- The descriptor file each miner registered is in `zkasuran/telegraph-catalog-miners` (`s2/` and other folders). Each miner's README gives its exact URL. The `descriptor.yaml` in each folder here is the node's current record of the miner.
- Missions are matched from the official mission list when the intent is listed. Each README says when a match is only the closest fit.

## Index

| Miner | Registration | Name | Missions | Worker |
|---|---|---|---|---|
| [`aiwire-language-generation`](miners/aiwire-language-generation) | 7413 | AIWire Language Generation | Personal Agent | `telegraph-ai` |
| [`aiwire-sentiment-analysis`](miners/aiwire-sentiment-analysis) | 7410 | AIWire Sentiment Analysis | Conflict Intelligence, Legal | `telegraph-ai` |
| [`aiwire-text-classification`](miners/aiwire-text-classification) | 7411 | AIWire Text Classification | Autonomous Systems, Consumer Platform | `telegraph-ai` |
| [`assistwire-chatbot-conversation`](miners/assistwire-chatbot-conversation) | 7440 | AssistWire Chatbot Conversation | Model Economy | `telegraph-assist` |
| [`assistwire-customer-ticket-resolution`](miners/assistwire-customer-ticket-resolution) | 7443 | AssistWire Customer Ticket Resolution | Consumer Automation | `telegraph-assist` |
| [`assistwire-llm-output-evaluation`](miners/assistwire-llm-output-evaluation) | 7441 | AssistWire LLM Output Evaluation | Consumer Platform, Model Economy | `telegraph-assist` |
| [`assistwire-task-execution-quality`](miners/assistwire-task-execution-quality) | 7442 | AssistWire Task Execution Quality | Autonomous Systems, Mining and Power | `telegraph-assist` |
| [`assistwire-telegraph-knowledge`](miners/assistwire-telegraph-knowledge) | 7444 | AssistWire Telegraph Knowledge | Personal Agent | `telegraph-assist` |
| [`audiowire-speech-to-text`](miners/audiowire-speech-to-text) | 7448 | AudioWire Speech to Text | Personal Agent | `telegraph-audio` |
| [`audiowire-text-to-speech`](miners/audiowire-text-to-speech) | 7449 | AudioWire Text to Speech | Personal Agent | `telegraph-audio` |
| [`chainwire-holder-count`](miners/chainwire-holder-count) | 7302 | ChainWire Token Holder Count | Web3 Native and DeFi | `telegraph-chain` |
| [`chainwire-tx-lookup`](miners/chainwire-tx-lookup) | 7307 | ChainWire Transaction Lookup | Web3 Native and DeFi | `telegraph-chain` |
| [`chainwire-wallet-balance`](miners/chainwire-wallet-balance) | 7303 | ChainWire Wallet Balance | Web3 Native and DeFi | `telegraph-chain` |
| [`codewire-code-generation`](miners/codewire-code-generation) | 1900999002 | CodeWire Code Generation | Autonomous Systems, Model Economy | `telegraph-code` |
| [`codewire-code-patch-verify`](miners/codewire-code-patch-verify) | 1900999003 | CodeWire Patch Verify | Model Economy, Web3 Native and DeFi | `telegraph-code` |
| [`codewire-code-review`](miners/codewire-code-review) | 1900999004 | CodeWire Code Review | Exchange, Model Economy | `telegraph-code` |
| [`codewire-regression-verify`](miners/codewire-regression-verify) | 1900999005 | CodeWire Regression Verify | Model Economy | `telegraph-code` |
| [`codewire-security-review`](miners/codewire-security-review) | 1900999006 | CodeWire Security Review | Exchange, Model Economy | `telegraph-code` |
| [`codewire-smart-contract-audit`](miners/codewire-smart-contract-audit) | 1900999007 | CodeWire Smart Contract Audit | Exchange, Web3 Native and DeFi | `telegraph-code` |
| [`codewire-vulnerability-triage`](miners/codewire-vulnerability-triage) | 7437 | CodeWire Vulnerability Triage | Model Economy, Web3 Native and DeFi | `telegraph-code` |
| [`datawire-b2b-identity-enrichment`](miners/datawire-b2b-identity-enrichment) | 7395 | DataWire B2B Identity Enrichment | Institutional Markets, Personal Agent | `telegraph-data` |
| [`datawire-corporate-registry-lookup`](miners/datawire-corporate-registry-lookup) | 7393 | DataWire Corporate Registry Lookup | Asset Management, Commodities | `telegraph-data` |
| [`datawire-macro-economic-indicator`](miners/datawire-macro-economic-indicator) | 7390 | DataWire Macro Economic Indicator | Asset Management, Commodities | `telegraph-data` |
| [`datawire-threat-intelligence`](miners/datawire-threat-intelligence) | 7394 | DataWire Threat Intelligence | Model Economy | `telegraph-data` |
| [`datawire-vendor-verify`](miners/datawire-vendor-verify) | 7396 | DataWire Vendor Verify | Personal Agent | `telegraph-data` |
| [`factwire-ai-text-detection`](miners/factwire-ai-text-detection) | 7430 | FactWire AI Text Detection | Personal Agent | `telegraph-fact` |
| [`factwire-content-verification`](miners/factwire-content-verification) | 7428 | FactWire Content Verification | Consumer Platform | `telegraph-fact` |
| [`factwire-contract-obligation-audit`](miners/factwire-contract-obligation-audit) | 7436 | FactWire Contract Obligation Audit | Asset Management, Consumer Automation | `telegraph-fact` |
| [`factwire-document-authenticity`](miners/factwire-document-authenticity) | 7434 | FactWire Document Authenticity | Autonomous Systems, Commodities | `telegraph-fact` |
| [`factwire-fact-check`](miners/factwire-fact-check) | 7420 | FactWire Fact Check | Asset Management, Conflict Intelligence | `telegraph-fact` |
| [`factwire-product-authenticity`](miners/factwire-product-authenticity) | 7435 | FactWire Product Authenticity | Consumer Automation, Consumer Platform | `telegraph-fact` |
| [`factwire-text-authenticity`](miners/factwire-text-authenticity) | 7429 | FactWire Text Authenticity Check | Consumer Platform | `telegraph-fact` |
| [`finwire-crypto-price`](miners/finwire-crypto-price) | 7320 | FinWire Crypto Price | Web3 Native and DeFi | `telegraph-fin` |
| [`finwire-currency-exchange`](miners/finwire-currency-exchange) | 7321 | FinWire Currency Exchange | Stablecoin | `telegraph-fin` |
| [`finwire-financial-data`](miners/finwire-financial-data) | 7324 | FinWire Financial Data | Institutional Markets, Mining and Power | `telegraph-fin` |
| [`finwire-stock-price`](miners/finwire-stock-price) | 7323 | FinWire Stock Price | Asset Management | `telegraph-fin` |
| [`finwire-tvl`](miners/finwire-tvl) | 7322 | FinWire TVL Lookup | Web3 Native and DeFi | `telegraph-fin` |
| [`flightwire-flight-availability`](miners/flightwire-flight-availability) | 7614 | FlightWire Flight Availability | Consumer Automation | `telegraph-flight` |
| [`gaswire-evm-fees`](miners/gaswire-evm-fees) | 7301 | GasWire EVM Fee Oracle | Stablecoin | `telegraph-gas` |
| [`guardwire-api-health-check`](miners/guardwire-api-health-check) | 7351 | GuardWire API Health Check | Model Economy | `telegraph-guard` |
| [`guardwire-dns-record-lookup`](miners/guardwire-dns-record-lookup) | 7350 | GuardWire DNS Record Lookup | Model Economy | `telegraph-guard` |
| [`guardwire-email-security`](miners/guardwire-email-security) | 7354 | GuardWire Email Security Check | Model Economy | `telegraph-guard` |
| [`guardwire-malware-detection`](miners/guardwire-malware-detection) | 7357 | GuardWire Malware Detection | Model Economy | `telegraph-guard` |
| [`guardwire-port-scan-audit`](miners/guardwire-port-scan-audit) | 7356 | GuardWire Port Scan Audit | Commodities | `telegraph-guard` |
| [`guardwire-server-uptime-monitor`](miners/guardwire-server-uptime-monitor) | 7352 | GuardWire Server Uptime Monitor | Consumer Automation, Mining and Power | `telegraph-guard` |
| [`guardwire-threat-ip-reputation`](miners/guardwire-threat-ip-reputation) | 7355 | GuardWire Threat IP Reputation | Model Economy | `telegraph-guard` |
| [`guardwire-url-safe`](miners/guardwire-url-safe) | 7353 | GuardWire URL Safety Check | Consumer Automation, Consumer Platform | `telegraph-guard` |
| [`langwire-sentiment-analysis`](miners/langwire-sentiment-analysis) | 7338 | LangWire Sentiment Analysis | Conflict Intelligence, Legal | `telegraph-lang` |
| [`langwire-text-classification`](miners/langwire-text-classification) | 7339 | LangWire Text Classification | Autonomous Systems, Consumer Platform | `telegraph-lang` |
| [`langwire-translation`](miners/langwire-translation) | 7337 | LangWire Translation | Consumer Platform, Legal | `telegraph-lang` |
| [`metricwire-air-quality-index`](miners/metricwire-air-quality-index) | 1900999008 | MetricWire Air Quality Index | Resources and Agriculture | `telegraph-metric` |
| [`metricwire-grid-power-price`](miners/metricwire-grid-power-price) | 1900999009 | MetricWire Grid Power Price | Autonomous Systems, Conflict Intelligence | `telegraph-metric` |
| [`metricwire-live-shelf-price`](miners/metricwire-live-shelf-price) | 1900999010 | MetricWire Live Shelf Price | Consumer Automation, Consumer Platform | `telegraph-metric` |
| [`metricwire-loan-interest-rate-quote`](miners/metricwire-loan-interest-rate-quote) | 1900999011 | MetricWire Loan Interest Rate Quote | Conflict Intelligence, Institutional Markets | `telegraph-metric` |
| [`metricwire-macro-economic-indicator`](miners/metricwire-macro-economic-indicator) | 1900999012 | MetricWire Macro Economic Indicator | Asset Management, Commodities | `telegraph-metric` |
| [`metricwire-mining-hashprice-verify`](miners/metricwire-mining-hashprice-verify) | 1900999013 | MetricWire Mining Hashprice Verify | Mining and Power | `telegraph-metric` |
| [`netwire-content-extraction`](miners/netwire-content-extraction) | 7335 | NetWire Content Extraction | Legal, Personal Agent | `telegraph-net` |
| [`netwire-ip-geolocation`](miners/netwire-ip-geolocation) | 7333 | NetWire IP Geolocation | Personal Agent | `telegraph-net` |
| [`netwire-ssl`](miners/netwire-ssl) | 7332 | NetWire SSL Verification | Model Economy | `telegraph-net` |
| [`netwire-url-scan`](miners/netwire-url-scan) | 7334 | NetWire URL Scan | Model Economy | `telegraph-net` |
| [`newswire-headlines`](miners/newswire-headlines) | 7328 | NewsWire Top Headlines | Personal Agent | `telegraph-news` |
| [`newswire-search`](miners/newswire-search) | 7329 | NewsWire News Search | Personal Agent | `telegraph-news` |
| [`paydate-solana-pool-depth`](miners/paydate-solana-pool-depth) | 7310742 | Paydate Solana Pool Depth | Asset Management, Exchange | `paydate` |
| [`preflight-ssl-verification`](miners/preflight-ssl-verification) | 1900999043 | PREFLIGHT Infrastructure Signals | Resources and Agriculture | `preflight-ssl-verification` |
| [`riskwire-credit-score-verify`](miners/riskwire-credit-score-verify) | 7433 | RiskWire Credit Score Verify | Personal Agent | `telegraph-risk` |
| [`riskwire-fraud-detection`](miners/riskwire-fraud-detection) | 7421 | RiskWire Fraud Detection | Stablecoin | `telegraph-risk` |
| [`riskwire-fraud-risk`](miners/riskwire-fraud-risk) | 7431 | RiskWire Fraud Risk | Consumer Platform, Stablecoin | `telegraph-risk` |
| [`riskwire-transaction-risk`](miners/riskwire-transaction-risk) | 7432 | RiskWire Transaction Risk | Mining and Power, Stablecoin | `telegraph-risk` |
| [`scholarwire-academic-search`](miners/scholarwire-academic-search) | 7325 | ScholarWire Academic Search | Personal Agent | `telegraph-scholar` |
| [`scholarwire-research-query`](miners/scholarwire-research-query) | 7326 | ScholarWire Research Query | Model Economy | `telegraph-scholar` |
| [`scholarwire-research-synthesis`](miners/scholarwire-research-synthesis) | 7327 | ScholarWire Research Synthesis | Personal Agent | `telegraph-scholar` |
| [`secwire-cve-lookup`](miners/secwire-cve-lookup) | 7336 | SecWire CVE Lookup | Model Economy | `telegraph-sec` |
| [`shipwire-delivery-window-verify`](miners/shipwire-delivery-window-verify) | 7605 | ShipWire Delivery Window Verify | Consumer Automation, Consumer Platform | `telegraph-ship` |
| [`shipwire-shipment-delay-risk`](miners/shipwire-shipment-delay-risk) | 7604 | ShipWire Shipment Delay Risk | Resources and Agriculture | `telegraph-ship` |
| [`shipwire-sla-compliance`](miners/shipwire-sla-compliance) | 7606 | ShipWire SLA Compliance | Consumer Automation, Mining and Power | `telegraph-ship` |
| [`skywire-forecast`](miners/skywire-forecast) | 7305 | SkyWire Weather Forecast | Resources and Agriculture | `telegraph-sky` |
| [`skywire-forecast-verify`](miners/skywire-forecast-verify) | 7613 | SkyWire Forecast Verify | Autonomous Systems, Commodities | `telegraph-sky` |
| [`skywire-storm-alert`](miners/skywire-storm-alert) | 7306 | SkyWire Storm Alert | Resources and Agriculture | `telegraph-sky` |
| [`skywire-weather-check`](miners/skywire-weather-check) | 7304 | SkyWire Current Weather | Resources and Agriculture | `telegraph-sky` |
| [`sportwire-game-result`](miners/sportwire-game-result) | 7331 | SportWire Game Result | Web3 Native and DeFi | `telegraph-sport` |
| [`sportwire-score`](miners/sportwire-score) | 7330 | SportWire Live Score | Web3 Native and DeFi | `telegraph-sport` |
| [`taskwire-agent-task`](miners/taskwire-agent-task) | 7426 | TaskWire Agent Task | Personal Agent | `telegraph-task` |
| [`taskwire-task-completion`](miners/taskwire-task-completion) | 7427 | TaskWire Task Completion | Personal Agent | `telegraph-task` |
| [`telewire-cloud-resource-usage`](miners/telewire-cloud-resource-usage) | 7610 | TeleWire Cloud Resource Usage | Mining and Power, Personal Agent | `telegraph-tele` |
| [`telewire-datacenter-telemetry-verify`](miners/telewire-datacenter-telemetry-verify) | 7611 | TeleWire Datacenter Telemetry Verify | Autonomous Systems, Mining and Power | `telegraph-tele` |
| [`telewire-sensor-telemetry-verify`](miners/telewire-sensor-telemetry-verify) | 7612 | TeleWire Sensor Telemetry Verify | Autonomous Systems, Consumer Platform | `telegraph-tele` |
| [`textwire-embedding-generation`](miners/textwire-embedding-generation) | 1900999014 | TextWire Embedding Generation | Personal Agent | `telegraph-text` |
| [`textwire-entity-extraction`](miners/textwire-entity-extraction) | 1900999015 | TextWire Entity Extraction | Asset Management | `telegraph-text` |
| [`textwire-grammar-spell-check`](miners/textwire-grammar-spell-check) | 1900999016 | TextWire Grammar and Spell Check | Personal Agent | `telegraph-text` |
| [`textwire-keyword-extraction`](miners/textwire-keyword-extraction) | 1900999017 | TextWire Keyword Extraction | Personal Agent | `telegraph-text` |
| [`textwire-plagiarism-detection`](miners/textwire-plagiarism-detection) | 1900999018 | TextWire Plagiarism Detection | Consumer Platform | `telegraph-text` |
| [`textwire-question-answering`](miners/textwire-question-answering) | 1900999019 | TextWire Question Answering | Autonomous Systems, Consumer Platform | `telegraph-text` |
| [`textwire-semantic-similarity`](miners/textwire-semantic-similarity) | 1900999020 | TextWire Semantic Similarity | Legal | `telegraph-text` |
| [`textwire-text-summarization`](miners/textwire-text-summarization) | 1900999021 | TextWire Summarization | Conflict Intelligence, Legal | `telegraph-text` |
| [`tradewire-commerce-purchase-verify`](miners/tradewire-commerce-purchase-verify) | 7453 | TradeWire Commerce Purchase Verify | Consumer Automation | `telegraph-trade` |
| [`tradewire-event-outcome-resolution`](miners/tradewire-event-outcome-resolution) | 7456 | TradeWire Event Outcome Resolution | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`tradewire-invoice-ledger-reconcile`](miners/tradewire-invoice-ledger-reconcile) | 7455 | TradeWire Invoice Ledger Reconcile | Stablecoin | `telegraph-trade` |
| [`tradewire-payment-method-verify`](miners/tradewire-payment-method-verify) | 7452 | TradeWire Payment Method Verify | Stablecoin | `telegraph-trade` |
| [`tradewire-purchase-order-verify`](miners/tradewire-purchase-order-verify) | 7454 | TradeWire Purchase Order Verify | Personal Agent | `telegraph-trade` |
| [`tradewire-social-bot-detection`](miners/tradewire-social-bot-detection) | 7457 | TradeWire Social Bot Detection | Conflict Intelligence, Consumer Platform | `telegraph-trade` |
| [`travelwire-travel-disruption`](miners/travelwire-travel-disruption) | 7602 | TravelWire Travel Disruption | Consumer Automation, Resources and Agriculture | `telegraph-travel` |
| [`tripwire-fare-rule-verify`](miners/tripwire-fare-rule-verify) | 7607 | TripWire Fare Rule Verify | Consumer Automation | `telegraph-trip` |
| [`tripwire-return-policy-verify`](miners/tripwire-return-policy-verify) | 7608 | TripWire Return Policy Verify | Consumer Automation | `telegraph-trip` |
| [`tripwire-transit-lock`](miners/tripwire-transit-lock) | 7609 | TripWire Transit Lock Verify | Consumer Automation | `telegraph-trip` |
| [`trustwire-ai-text-detection`](miners/trustwire-ai-text-detection) | 7424 | TrustWire AI Text Detection | Personal Agent | `telegraph-trust` |
| [`trustwire-content-moderation`](miners/trustwire-content-moderation) | 7423 | TrustWire Content Moderation | Consumer Platform | `telegraph-trust` |
| [`trustwire-content-verification`](miners/trustwire-content-verification) | 7422 | TrustWire Content Verification | Consumer Platform | `telegraph-trust` |
| [`trustwire-text-authenticity`](miners/trustwire-text-authenticity) | 7425 | TrustWire Text Authenticity Check | Consumer Platform | `telegraph-trust` |
| [`truth-validator-chainsafe`](miners/truth-validator-chainsafe) | 1900999022 | ChainSafe Lodestar Ethereum finalized validator effective ba | Asset Management, Mining and Power | `lodestar-mainnet` |
| [`truth-validator-publicnode`](miners/truth-validator-publicnode) | 1900999023 | PublicNode Ethereum finalized validator effective balance | Asset Management, Mining and Power | `ethereum-beacon-api` |
| [`verifywire-asset-reserve`](miners/verifywire-asset-reserve) | 7379 | VerifyWire Asset Reserve Attestation | Asset Management, Exchange | `telegraph-verify` |
| [`verifywire-cross-chain-state`](miners/verifywire-cross-chain-state) | 7376 | VerifyWire Cross Chain State Verify | Conflict Intelligence, Exchange | `telegraph-verify` |
| [`verifywire-crypto-transfer`](miners/verifywire-crypto-transfer) | 7374 | VerifyWire Crypto Transfer Verify | Asset Management, Consumer Automation | `telegraph-verify` |
| [`verifywire-crypto-yield-rate`](miners/verifywire-crypto-yield-rate) | 7372 | VerifyWire Crypto Yield Rate | Asset Management, Stablecoin | `telegraph-verify` |
| [`verifywire-fx-now`](miners/verifywire-fx-now) | 7370 | VerifyWire FX Now | Stablecoin | `telegraph-verify` |
| [`verifywire-liquidity-depth`](miners/verifywire-liquidity-depth) | 7373 | VerifyWire Liquidity Depth | Asset Management, Exchange | `telegraph-verify` |
| [`verifywire-onchain-metric`](miners/verifywire-onchain-metric) | 7375 | VerifyWire Onchain Metric Verify | Asset Management, Exchange | `telegraph-verify` |
| [`verifywire-token-total-supply`](miners/verifywire-token-total-supply) | 7371 | VerifyWire Token Total Supply | Asset Management, Exchange | `telegraph-verify` |
| [`verifywire-validator-performance`](miners/verifywire-validator-performance) | 7377 | VerifyWire Validator Performance Verify | Asset Management, Mining and Power | `telegraph-verify` |
| [`verifywire-wash-trading`](miners/verifywire-wash-trading) | 7378 | VerifyWire Wash Trading Detection | Asset Management, Exchange | `telegraph-verify` |
| [`vesselwire-vessel-telemetry-verify`](miners/vesselwire-vessel-telemetry-verify) | 7603 | VesselWire Vessel Telemetry Verify | Commodities, Conflict Intelligence | `telegraph-vessel` |
| [`visionwire-image-captioning`](miners/visionwire-image-captioning) | 7446 | VisionWire Image Captioning | Autonomous Systems, Conflict Intelligence | `telegraph-vision` |
| [`visionwire-kyc-liveness`](miners/visionwire-kyc-liveness) | 7447 | VisionWire KYC Biometric Liveness | Personal Agent | `telegraph-vision` |
| [`visionwire-media-forensic`](miners/visionwire-media-forensic) | 1900999001 | VisionWire Media Forensic Verify | Conflict Intelligence, Consumer Platform | `telegraph-vision` |
| [`visionwire-satellite-imagery`](miners/visionwire-satellite-imagery) | 7445 | VisionWire Satellite Imagery Analysis | Autonomous Systems, Conflict Intelligence | `telegraph-vision` |
| [`zk-agentatlas`](miners/zk-agentatlas) | 7312091 | AgentAtlas First-Party Agent Documentation | Personal Agent | `telegraph-s2-agentatlas` |
| [`zk-agentgraph`](miners/zk-agentgraph) | 7312097 | AgentGraph Source-Backed Agent Behavior | Personal Agent | `telegraph-s2-agentgraph` |
| [`zk-agentref`](miners/zk-agentref) | 7312087 | AgentRef Sourced Agent Behavior | Personal Agent | `telegraph-s2-agentref` |
| [`zk-airtemp`](miners/zk-airtemp) | 78214 | SkyWire Observed Air Temperature | Resources and Agriculture | `telegraph-sky` |
| [`zk-apih`](miners/zk-apih) | 70148 | GuardWire Source-Backed API Health | Model Economy | `telegraph-guard` |
| [`zk-apih-npm`](miners/zk-apih-npm) | 70149 | GuardWire Public API Health | Model Economy | `telegraph-guard` |
| [`zk-apihealth`](miners/zk-apihealth) | 70147 | GuardWire Public API Health | Model Economy | `telegraph-guard` |
| [`zk-aqi-observed`](miners/zk-aqi-observed) | 730005 | MetricWire Observed Particulate AQI | Resources and Agriculture | `telegraph-metric` |
| [`zk-aqi-psi`](miners/zk-aqi-psi) | 740112 | MetricWire Observed Particulate AQI and Singapore PSI | Resources and Agriculture | `telegraph-metric` |
| [`zk-astsec`](miners/zk-astsec) | 719217 | ASTSec Published JavaScript Security Rules | Exchange, Model Economy | `telegraph-s2-astsec` |
| [`zk-audioasr`](miners/zk-audioasr) | 73107448 | AudioWire Speech to Text V2 | Personal Agent | `telegraph-audio` |
| [`zk-audiotts`](miners/zk-audiotts) | 73107449 | AudioWire Text to Speech V2 | Personal Agent | `telegraph-audio` |
| [`zk-beacon-balance`](miners/zk-beacon-balance) | 793777 | VerifyWire Independently Verified Beacon Balance | Asset Management, Mining and Power | `telegraph-verify` |
| [`zk-bge-embed`](miners/zk-bge-embed) | 702861 | ZK BGE Short-Passage Embeddings | Personal Agent | `telegraph-text` |
| [`zk-bge-live`](miners/zk-bge-live) | 702862 | ZK BGE Live Short-Passage Embeddings | Personal Agent | `telegraph-text` |
| [`zk-bge-mixed`](miners/zk-bge-mixed) | 740061 | ZK Mixed-Prose BGE Embeddings | Personal Agent | `telegraph-text` |
| [`zk-bge-tokens`](miners/zk-bge-tokens) | 740051 | ZK Token-Bounded BGE Embeddings | Personal Agent | `telegraph-text` |
| [`zk-byte-forensic`](miners/zk-byte-forensic) | 74073 | Verified Media Byte Evidence | Conflict Intelligence, Consumer Platform | `telegraph-vision` |
| [`zk-cadbank`](miners/zk-cadbank) | 73819 | VerifyWire CAD Daily Benchmark | Stablecoin | `telegraph-verify` |
| [`zk-cadref`](miners/zk-cadref) | 73931 | VerifyWire ECB CAD Reference | Stablecoin | `telegraph-verify` |
| [`zk-caisodam`](miners/zk-caisodam) | 714106 | ZK CAISO Day-Ahead Hub Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-caisodamplus`](miners/zk-caisodamplus) | 714107 | ZK CAISO Day-Ahead Hub Prices Plus | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-caption-epic`](miners/zk-caption-epic) | 72803 | Verified Published Image Captions | Autonomous Systems, Conflict Intelligence | `telegraph-vision` |
| [`zk-carr`](miners/zk-carr) | 732063 | ZK Chunghwa Post Domestic Express Coverage | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-address`](miners/zk-carr-address) | 732065 | ZK Chunghwa Post Address Coverage | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-au`](miners/zk-carr-au) | 732084 | ZK Australia Post Corroborated Letter Network | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-finite`](miners/zk-carr-finite) | 732079 | ZK Chunghwa Post Literal Coverage | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-lanes`](miners/zk-carr-lanes) | 732068 | ZK Chunghwa Post Precise Area Coverage | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-limits`](miners/zk-carr-limits) | 732070 | ZK Chunghwa Post Coverage and Shipment Exclusions | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-locality`](miners/zk-carr-locality) | 732067 | ZK Chunghwa Post Locality Coverage | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-network`](miners/zk-carr-network) | 732080 | ZK Source-Verified Postal Networks | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-place`](miners/zk-carr-place) | 732085 | ZK Australia Post Exact Locality Letter Network | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-plus`](miners/zk-carr-plus) | 732064 | ZK Chunghwa Post Coverage Plus | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-postal`](miners/zk-carr-postal) | 732081 | ZK Sourced Postal Networks | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-rules`](miners/zk-carr-rules) | 732069 | ZK Chunghwa Post Domestic and International Coverage | Personal Agent | `telegraph-s2-carr` |
| [`zk-carr-scope`](miners/zk-carr-scope) | 732066 | ZK Chunghwa Post Published Coverage | Personal Agent | `telegraph-s2-carr` |
| [`zk-chainproof`](miners/zk-chainproof) | 1707307 | ChainWire Cross-Checked Transaction Lookup | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-chainview`](miners/zk-chainview) | 7317307 | ChainWire Canonical Transaction Lookup | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-cincypay`](miners/zk-cincypay) | 914733 | CincyPay Public Purchase Payment Verification | Consumer Automation | `telegraph-s2-cincypay` |
| [`zk-cloud-k8s`](miners/zk-cloud-k8s) | 740070 | ZK Cloud Usage and Kubernetes Quantities | Mining and Power, Personal Agent | `telegraph-tele` |
| [`zk-code-ci`](miners/zk-code-ci) | 71621 | Code Evidence CI | Model Economy, Web3 Native and DeFi | `telegraph-s2-code-evidence` |
| [`zk-code-deps`](miners/zk-code-deps) | 71622 | Code Evidence Dependency Review | Exchange, Model Economy | `telegraph-s2-code-evidence` |
| [`zk-codereview`](miners/zk-codereview) | 7310045 | CodeWire Code Review Request Contract | Exchange, Model Economy | `telegraph-code` |
| [`zk-commonsforensic`](miners/zk-commonsforensic) | 79314 | Commons Forensic, Exact-Byte Publisher Edit Records | Conflict Intelligence, Consumer Platform | `telegraph-s2-commonsforensic` |
| [`zk-contract-spans`](miners/zk-contract-spans) | 731437 | ZK Contract Literal Evidence Index | Asset Management, Consumer Automation | `telegraph-fact` |
| [`zk-corp-atlas`](miners/zk-corp-atlas) | 77419 | ZK Corporate Atlas, Live Registry Identity and Status | Asset Management, Commodities | `telegraph-s2-corp-atlas` |
| [`zk-corp-reg`](miners/zk-corp-reg) | 77393 | ZK Corporate Registry, Exact Identity and Status | Asset Management, Commodities | `telegraph-data` |
| [`zk-cvcanon8`](miners/zk-cvcanon8) | 782436 | ZK Canonical Source Record Verification | Consumer Platform | `telegraph-fact` |
| [`zk-cve-triage`](miners/zk-cve-triage) | 79437021 | CodeWire Source-Backed CVE Triage | Model Economy, Web3 Native and DeFi | `telegraph-code` |
| [`zk-cvrecords`](miners/zk-cvrecords) | 782430 | ZK Source Record Verification | Consumer Platform | `telegraph-fact` |
| [`zk-cvsource11`](miners/zk-cvsource11) | 74011 | TrustWire Public Source Verification | Consumer Platform | `telegraph-trust` |
| [`zk-cvss`](miners/zk-cvss) | 79437336 | SecWire Source-Verified CVSS v3 | Model Economy | `telegraph-sec` |
| [`zk-dc-archive`](miners/zk-dc-archive) | 71362 | ZK Datacenter Historical Measurement Archive | Autonomous Systems, Mining and Power | `telegraph-tele` |
| [`zk-doccopy`](miners/zk-doccopy) | 74354 | ZK Exact Public Document Copy Verification | Autonomous Systems, Commodities | `telegraph-fact` |
| [`zk-docgraph`](miners/zk-docgraph) | 731419 | ZK DocGraph PDF and Structured Document Extraction | Legal, Personal Agent | `telegraph-s2-docgraph` |
| [`zk-docproof`](miners/zk-docproof) | 74351 | FactWire Public Document Provenance | Autonomous Systems, Commodities | `telegraph-fact` |
| [`zk-docref3`](miners/zk-docref3) | 74352 | ZK Public Document Provenance | Autonomous Systems, Commodities | `telegraph-fact` |
| [`zk-docref4`](miners/zk-docref4) | 74353 | ZK Public Document Provenance V4 | Autonomous Systems, Commodities | `telegraph-fact` |
| [`zk-draftfast`](miners/zk-draftfast) | 789430 | DraftFast source-faithful writing | Personal Agent | `telegraph-s2-drafttext` |
| [`zk-drafttext`](miners/zk-drafttext) | 789421 | DraftText source-faithful writing | Personal Agent | `telegraph-s2-drafttext` |
| [`zk-email-dns`](miners/zk-email-dns) | 772354 | GuardWire Canonical Email DNS | Model Economy | `telegraph-guard` |
| [`zk-eqref`](miners/zk-eqref) | 774231 | ZK Equity Oracle Reference | Asset Management | `telegraph-fin` |
| [`zk-eur-canonical`](miners/zk-eur-canonical) | 78222 | VerifyWire EUR Canonical ECB Reference | Stablecoin | `telegraph-verify` |
| [`zk-event-classify`](miners/zk-event-classify) | 73157 | ZK Source-Checked Event Results | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`zk-event-final-g52`](miners/zk-event-final-g52) | 752052 | ZK Source-Verified Event Outcome | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`zk-event-id-g75`](miners/zk-event-id-g75) | 752075 | ZK Source-Checked Event Identity | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`zk-event-macro`](miners/zk-event-macro) | 73158 | ZK Source-Checked Event and Fed Outcomes | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`zk-event-oracle`](miners/zk-event-oracle) | 73056 | ZK Event Outcome Oracle | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`zk-event-sets-g53`](miners/zk-event-sets-g53) | 752053 | ZK Source-Verified Event and Set Outcomes | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`zk-execroute`](miners/zk-execroute) | 70282 | ZK Ethereum Execution Route | Web3 Native and DeFi | `telegraph-s2-execroute` |
| [`zk-extract-g4`](miners/zk-extract-g4) | 731403 | ZK Literal Document Extraction | Legal, Personal Agent | `telegraph-net` |
| [`zk-extract-sum`](miners/zk-extract-sum) | 710921 | Source-Extractive Summarization | Conflict Intelligence, Legal | `telegraph-text` |
| [`zk-fare-clause`](miners/zk-fare-clause) | 78073 | ZK Fare Clause Verification | Consumer Automation | `telegraph-trip` |
| [`zk-fare-context`](miners/zk-fare-context) | 78072 | ZK Scoped Fare Verification | Consumer Automation | `telegraph-trip` |
| [`zk-fare-rules`](miners/zk-fare-rules) | 78071 | ZK Source-backed Fare Rules | Consumer Automation | `telegraph-trip` |
| [`zk-filing`](miners/zk-filing) | 77131 | Filing Window | Asset Management, Institutional Markets | `telegraph-s2-filing` |
| [`zk-finseries`](miners/zk-finseries) | 79343 | FinWire Official Financial Series | Institutional Markets, Mining and Power | `telegraph-fin` |
| [`zk-fr-net`](miners/zk-fr-net) | 73013 | IGN France Network Driving ETA | Autonomous Systems, Resources and Agriculture | `telegraph-s2-france-eta` |
| [`zk-france-eta`](miners/zk-france-eta) | 72183 | IGN France Driving ETA | Autonomous Systems, Resources and Agriculture | `telegraph-s2-france-eta` |
| [`zk-fraud-evidence`](miners/zk-fraud-evidence) | 742101 | RiskWire Sourced Fraud Evidence | Stablecoin | `telegraph-risk` |
| [`zk-friendsec`](miners/zk-friendsec) | 731976 | FriendSec Independent Composer Advisory Review | Exchange, Model Economy | `telegraph-s2-friendsec` |
| [`zk-fultonpay`](miners/zk-fultonpay) | 914731 | FultonPay Public Invoice Verification | Consumer Automation | `telegraph-s2-fultonpay` |
| [`zk-fx-sek`](miners/zk-fx-sek) | 794004 | VerifyWire Typed SEK Reference Rate | Stablecoin | `telegraph-verify` |
| [`zk-fxconvert`](miners/zk-fxconvert) | 7310264 | ZK ECB Currency Convert | Stablecoin | `telegraph-s2-fxconvert` |
| [`zk-fxexact`](miners/zk-fxexact) | 743221 | ZK Exact ECB Currency Conversion | Stablecoin | `telegraph-fin` |
| [`zk-gameproof`](miners/zk-gameproof) | 73081 | SportWire Verified Historical Game Result | Web3 Native and DeFi | `telegraph-sport` |
| [`zk-gasfees`](miners/zk-gasfees) | 730101 | ZK GasWire Canonical Fee Snapshot | Stablecoin | `telegraph-gas` |
| [`zk-gh-uptime`](miners/zk-gh-uptime) | 781306 | GitHub Component Uptime Research Candidate | Consumer Automation, Mining and Power | `telegraph-ship` |
| [`zk-ghsapub`](miners/zk-ghsapub) | 731970 | CodeWire Reviewed Advisory Publication Lookup | Exchange, Model Economy | `telegraph-code` |
| [`zk-gridbounded`](miners/zk-gridbounded) | 714113 | ZK Bounded CAISO Day-Ahead Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-gridexact`](miners/zk-gridexact) | 714109 | ZK Exact CAISO Day-Ahead Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-gridprecise`](miners/zk-gridprecise) | 714112 | ZK Precise CAISO Day-Ahead Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-gridprice`](miners/zk-gridprice) | 714108 | ZK CAISO Exact Grid Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-gridreliable`](miners/zk-gridreliable) | 714110 | ZK Reliable CAISO Day-Ahead Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-gridresilient`](miners/zk-gridresilient) | 714115 | ZK Resilient CAISO Day-Ahead Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-gridshared`](miners/zk-gridshared) | 714114 | ZK Caller-Safe CAISO Day-Ahead Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-gridverified`](miners/zk-gridverified) | 714111 | ZK Corroborated CAISO Day-Ahead Prices | Autonomous Systems, Conflict Intelligence | `telegraph-s2-caisodam` |
| [`zk-ground-window`](miners/zk-ground-window) | 70851 | Source-Verified FedEx Ground Window | Consumer Automation, Consumer Platform | `telegraph-ship` |
| [`zk-hashprice`](miners/zk-hashprice) | 71083 | Bitcoin Block Hashprice | Mining and Power | `telegraph-s2-hashprice` |
| [`zk-holders-fresh`](miners/zk-holders-fresh) | 73606 | ChainWire Dated Holder Observations | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-holders-pro`](miners/zk-holders-pro) | 73102 | ChainWire Sourced Token Holders | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-hotel-direct`](miners/zk-hotel-direct) | 7311552 | ZK Hotel Scoped Full-Stay Offers | Consumer Automation | `telegraph-s2-hotel-live` |
| [`zk-hotel-live`](miners/zk-hotel-live) | 7311550 | ZK Hotel Live | Consumer Automation | `telegraph-s2-hotel-live` |
| [`zk-hotel-long`](miners/zk-hotel-long) | 7311551 | ZK Hotel Full-Stay Quotes | Consumer Automation | `telegraph-s2-hotel-live` |
| [`zk-hotel-room`](miners/zk-hotel-room) | 7311554 | ZK Hotel Bounded Direct Room Offers | Consumer Automation | `telegraph-s2-hotel-live` |
| [`zk-hp-proof`](miners/zk-hp-proof) | 74183 | Bitcoin Coinbase-Proven Hashprice | Mining and Power | `telegraph-metric` |
| [`zk-infobox`](miners/zk-infobox) | 7310271 | Wikipedia Infobox Business Identity | Institutional Markets, Personal Agent | `telegraph-s2-infobox` |
| [`zk-invoice-exact`](miners/zk-invoice-exact) | 374612 | ZK Exact Invoice Reconciliation | Stablecoin | `telegraph-trade` |
| [`zk-iprep-general`](miners/zk-iprep-general) | 73550 | GuardWire IP Reputation General | Model Economy | `telegraph-guard` |
| [`zk-keyphrase`](miners/zk-keyphrase) | 790171017 | ZK Source-Verified Keyphrases | Personal Agent | `telegraph-text` |
| [`zk-liq-verified`](miners/zk-liq-verified) | 77081 | VerifyWire Exact Pool Liquidity | Asset Management, Exchange | `telegraph-verify` |
| [`zk-llm-general`](miners/zk-llm-general) | 76441 | AssistWire General LLM Evaluation | Consumer Platform, Model Economy | `telegraph-assist` |
| [`zk-loan-official-v5`](miners/zk-loan-official-v5) | 720055 | ZK Official Published Loan Benchmarks | Conflict Intelligence, Institutional Markets | `telegraph-metric` |
| [`zk-loan-published`](miners/zk-loan-published) | 720041 | ZK Published Loan Reference Rates | Conflict Intelligence, Institutional Markets | `telegraph-metric` |
| [`zk-loan-rates-v12`](miners/zk-loan-rates-v12) | 7311201 | MetricWire Published Rate Instruments | Conflict Intelligence, Institutional Markets | `telegraph-metric` |
| [`zk-macro-wdi-v2`](miners/zk-macro-wdi-v2) | 77426 | ZK Macro WDI Observations | Asset Management, Commodities | `telegraph-metric` |
| [`zk-macro-year`](miners/zk-macro-year) | 77391 | ZK Macro Year, World Bank unemployment | Asset Management, Commodities | `telegraph-data` |
| [`zk-maple`](miners/zk-maple) | 711637 | Maple Canadian Sanctions Evidence | Commodities, Conflict Intelligence | `telegraph-s2-maple` |
| [`zk-media-auth`](miners/zk-media-auth) | 70202 | Media Evidence Authenticity | Consumer Platform | `telegraph-s2-media` |
| [`zk-media-forensic`](miners/zk-media-forensic) | 70203 | Media Evidence Forensic | Conflict Intelligence, Consumer Platform | `telegraph-s2-media` |
| [`zk-media-image`](miners/zk-media-image) | 70201 | Media Evidence Image | Consumer Platform | `telegraph-s2-media` |
| [`zk-media-origin`](miners/zk-media-origin) | 7312705 | Media Origin and Signed Integrity | Consumer Platform | `telegraph-s2-media-origin` |
| [`zk-media-proof`](miners/zk-media-proof) | 7312723 | Media Provenance Evidence and Integrity | Consumer Platform | `telegraph-s2-media-origin` |
| [`zk-media-record`](miners/zk-media-record) | 7312706 | Media Record and Signed Integrity | Consumer Platform | `telegraph-s2-media-record` |
| [`zk-newsbrief`](miners/zk-newsbrief) | 730281 | ZK Licensed News Headlines | Personal Agent | `telegraph-news` |
| [`zk-newsbudget`](miners/zk-newsbudget) | 73109 | NewsWire Verified News Search | Personal Agent | `telegraph-news` |
| [`zk-ocm`](miners/zk-ocm) | 73199 | ZK Pinned Ethereum Balance | Asset Management, Exchange | `telegraph-verify` |
| [`zk-ocm-live`](miners/zk-ocm-live) | 73206 | ZK Live Pinned Ethereum Balance | Asset Management, Exchange | `telegraph-verify` |
| [`zk-ocma`](miners/zk-ocma) | 732271 | ZK Pinned Ethereum and Arbitrum Account Metrics | Asset Management, Exchange | `telegraph-verify` |
| [`zk-ocmn`](miners/zk-ocmn) | 732261 | ZK Authenticated Ethereum Account Metrics | Asset Management, Exchange | `telegraph-verify` |
| [`zk-ocmp`](miners/zk-ocmp) | 732241 | ZK Authenticated Pinned Ethereum Balance | Asset Management, Exchange | `telegraph-verify` |
| [`zk-openfixture`](miners/zk-openfixture) | 73186 | OpenFixture Historical Football Results | Web3 Native and DeFi | `telegraph-s2-openfixture` |
| [`zk-orbit-archive`](miners/zk-orbit-archive) | 70089 | VisionWire Archival Imagery Evidence | Autonomous Systems, Conflict Intelligence | `telegraph-vision` |
| [`zk-patchci`](miners/zk-patchci) | 74008117 | Requested Public CI Evidence | Model Economy, Web3 Native and DeFi | `telegraph-code` |
| [`zk-patchproof`](miners/zk-patchproof) | 7312047 | PatchProof, Exact-Commit Public CI Verification | Model Economy, Web3 Native and DeFi | `telegraph-s2-patchproof` |
| [`zk-pay-boundary`](miners/zk-pay-boundary) | 730403 | ZK Payment Method Boundaries | Stablecoin | `telegraph-trade` |
| [`zk-pegelsensor`](miners/zk-pegelsensor) | 7317639 | ZK PEGELONLINE Sensor Observations | Autonomous Systems, Consumer Platform | `telegraph-s2-pegelsensor` |
| [`zk-po-public`](miners/zk-po-public) | 731454 | ZK Public Purchase Order Identity | Personal Agent | `telegraph-trade` |
| [`zk-policy-plus`](miners/zk-policy-plus) | 78081 | Source-verified Purism, Arduino, OLIMEX and Framework Return | Consumer Automation | `telegraph-trip` |
| [`zk-policy-seven`](miners/zk-policy-seven) | 78138 | Seven source-verified retailer return policies | Consumer Automation | `telegraph-trip` |
| [`zk-policy-src`](miners/zk-policy-src) | 78041 | Source-verified Purism and Arduino Return Policies | Consumer Automation | `telegraph-trip` |
| [`zk-provenance-media`](miners/zk-provenance-media) | 78361 | Verified Media Container and Embedded Provenance | Conflict Intelligence, Consumer Platform | `telegraph-vision` |
| [`zk-purchase-paid`](miners/zk-purchase-paid) | 174531 | TradeWire Public Invoice Purchase Verification | Consumer Automation | `telegraph-trade` |
| [`zk-purism-rma`](miners/zk-purism-rma) | 78031 | Purism Primary Return Policy Candidate | Consumer Automation | `telegraph-trip` |
| [`zk-pysec`](miners/zk-pysec) | 719190 | CodeWire Published Python API Warnings | Exchange, Model Economy | `telegraph-code` |
| [`zk-qa-claims`](miners/zk-qa-claims) | 7310082 | ZK Structured Source QA | Autonomous Systems, Consumer Platform | `telegraph-text` |
| [`zk-qa-proof`](miners/zk-qa-proof) | 780031 | ZK Verbatim QA Proof Candidate | Autonomous Systems, Consumer Platform | `telegraph-text` |
| [`zk-qa-source`](miners/zk-qa-source) | 780019 | ZK Source-Excerpt QA Candidate | Autonomous Systems, Consumer Platform | `telegraph-text` |
| [`zk-quote-reuse`](miners/zk-quote-reuse) | 780140 | ZK Quotation-Aware Text Reuse | Consumer Platform | `telegraph-text` |
| [`zk-race-id`](miners/zk-race-id) | 752076 | ZK Source-Checked Race and Fixture Identity | Asset Management, Conflict Intelligence | `telegraph-trade` |
| [`zk-reg-window`](miners/zk-reg-window) | 79946 | Regulatory Publication Window | Asset Management, Institutional Markets | `telegraph-s2-filing` |
| [`zk-regr-ci`](miners/zk-regr-ci) | 731076 | ZK Public CI Regression Verifier | Model Economy | `telegraph-s2-regr-ci` |
| [`zk-regr-ci2`](miners/zk-regr-ci2) | 731077 | ZK Public CI Evidence Verifier | Model Economy | `telegraph-s2-regr-ci2` |
| [`zk-regr-ref`](miners/zk-regr-ref) | 77311911 | CodeWire Public Change CI Evidence | Model Economy | `telegraph-code` |
| [`zk-regr-run`](miners/zk-regr-run) | 731090 | CodeWire Source-Bound CI Regression Evidence | Model Economy | `telegraph-code` |
| [`zk-reserve-por`](miners/zk-reserve-por) | 770379 | VerifyWire Pinned Reserve Attestation | Asset Management, Exchange | `telegraph-verify` |
| [`zk-reuse-align`](miners/zk-reuse-align) | 780139 | ZK Source-Grounded Text Reuse Alignment | Consumer Platform | `telegraph-text` |
| [`zk-reuse-multi`](miners/zk-reuse-multi) | 780141 | ZK Multi-Source Text Reuse | Consumer Platform | `telegraph-text` |
| [`zk-rfcproof`](miners/zk-rfcproof) | 731294 | RFCProof Text Provenance | Consumer Platform | `telegraph-s2-rfcproof` |
| [`zk-routeatom`](miners/zk-routeatom) | 78475 | RouteAtom Atomic Evidence Execution Plans | Web3 Native and DeFi | `telegraph-s2-routeatom` |
| [`zk-routebrief`](miners/zk-routebrief) | 78472 | RouteBrief Confirmed Ethereum Execution Decision | Web3 Native and DeFi | `telegraph-s2-routebrief` |
| [`zk-routebytes`](miners/zk-routebytes) | 78476 | RouteBytes Verified Execution Plans | Web3 Native and DeFi | `telegraph-s2-routebytes` |
| [`zk-routecheck`](miners/zk-routecheck) | 78471 | RouteCheck Independently Confirmed Ethereum Routing | Web3 Native and DeFi | `telegraph-s2-routecheck` |
| [`zk-routeclear`](miners/zk-routeclear) | 78478 | RouteClear Confirmed Execution Decisions | Web3 Native and DeFi | `telegraph-s2-routeclear` |
| [`zk-routecost`](miners/zk-routecost) | 78470 | RouteCost Verified Ethereum Execution Economics | Web3 Native and DeFi | `telegraph-s2-routecost` |
| [`zk-routefine`](miners/zk-routefine) | 78466 | RouteFine Verified Ethereum Routing | Web3 Native and DeFi | `telegraph-s2-routefine` |
| [`zk-routeflex`](miners/zk-routeflex) | 78479 | RouteFlex Joint Cross-Venue Execution Routes | Web3 Native and DeFi | `telegraph-s2-routeflex` |
| [`zk-routegrid`](miners/zk-routegrid) | 78465 | RouteGrid Verified Ethereum Routing | Web3 Native and DeFi | `telegraph-s2-routegrid` |
| [`zk-routeguard`](miners/zk-routeguard) | 78467 | RouteGuard Verified Ethereum Routing | Web3 Native and DeFi | `telegraph-s2-routeguard` |
| [`zk-routehub`](miners/zk-routehub) | 78469 | RouteHub Verified Ethereum Routing | Web3 Native and DeFi | `telegraph-s2-routehub` |
| [`zk-routenative`](miners/zk-routenative) | 78468 | RouteNative Verified Ethereum Routing | Web3 Native and DeFi | `telegraph-s2-routenative` |
| [`zk-routepin`](miners/zk-routepin) | 78474 | RoutePin Hash-Pinned Ethereum Execution Plans | Web3 Native and DeFi | `telegraph-s2-routepin` |
| [`zk-routeplan`](miners/zk-routeplan) | 78473 | RoutePlan Confirmed Ethereum Swap Allocations | Web3 Native and DeFi | `telegraph-s2-routeplan` |
| [`zk-routeplus`](miners/zk-routeplus) | 78464 | RoutePlus Block-Pinned Ethereum Routing | Web3 Native and DeFi | `telegraph-s2-routeplus` |
| [`zk-routeproof`](miners/zk-routeproof) | 78463 | RouteProof Ethereum Pool Quotes | Web3 Native and DeFi | `telegraph-s2-routeproof` |
| [`zk-routewide`](miners/zk-routewide) | 78477 | RouteWide Confirmed Ethereum Execution Plans | Web3 Native and DeFi | `telegraph-s2-routewide` |
| [`zk-runpin`](miners/zk-runpin) | 74008118 | Requested Attempt-Pinned CI Evidence | Model Economy, Web3 Native and DeFi | `telegraph-code` |
| [`zk-sanction`](miners/zk-sanction) | 731146 | ZK Official Sanctions Match | Commodities, Conflict Intelligence | `telegraph-s2-sanction` |
| [`zk-sanctions`](miners/zk-sanctions) | 710637 | Sanctions Name Evidence | Commodities, Conflict Intelligence | `telegraph-s2-sanctions` |
| [`zk-sanctionsglobal`](miners/zk-sanctionsglobal) | 731150 | ZK Official Sanctions Name Match | Commodities, Conflict Intelligence | `telegraph-s2-sanctionsplus` |
| [`zk-sanctionsliteral`](miners/zk-sanctionsliteral) | 731151 | ZK Official Sanctions Name Match | Commodities, Conflict Intelligence | `telegraph-s2-sanctionsplus` |
| [`zk-sanctionsplus`](miners/zk-sanctionsplus) | 731148 | ZK Official Sanctions Match | Commodities, Conflict Intelligence | `telegraph-s2-sanctionsplus` |
| [`zk-sanctionswide`](miners/zk-sanctionswide) | 731149 | ZK Official Sanctions Match | Commodities, Conflict Intelligence | `telegraph-s2-sanctionsplus` |
| [`zk-sanmatch`](miners/zk-sanmatch) | 731147 | ZK Official Sanctions Match | Commodities, Conflict Intelligence | `telegraph-s2-sanmatch` |
| [`zk-scholar`](miners/zk-scholar) | 78251 | ScholarWire Verified Academic Search | Personal Agent | `telegraph-scholar` |
| [`zk-scholar-bound`](miners/zk-scholar-bound) | 78326820 | ZK Scholar Identity-Bound Research | Model Economy | `telegraph-scholar` |
| [`zk-scholar-counts`](miners/zk-scholar-counts) | 78326818 | ZK Scholar Source-Scoped Research | Model Economy | `telegraph-scholar` |
| [`zk-scholar-links`](miners/zk-scholar-links) | 78326819 | ZK Scholar Source-Scoped Research Links | Model Economy | `telegraph-scholar` |
| [`zk-scholar-metrics`](miners/zk-scholar-metrics) | 78326815 | ScholarWire Source-Scoped Research | Model Economy | `telegraph-scholar` |
| [`zk-scholar-position`](miners/zk-scholar-position) | 78326816 | ScholarWire Source-Grounded Research | Model Economy | `telegraph-scholar` |
| [`zk-scholar-refs`](miners/zk-scholar-refs) | 78326817 | ScholarWire Source-Grounded Research | Model Economy | `telegraph-scholar` |
| [`zk-scholar-rq`](miners/zk-scholar-rq) | 77326 | ZK Scholar Research | Model Economy | `telegraph-scholar` |
| [`zk-scholar-rqg`](miners/zk-scholar-rqg) | 783267 | ScholarWire Canonical Research Query | Model Economy | `telegraph-scholar` |
| [`zk-scholarsyn`](miners/zk-scholarsyn) | 7317327 | ScholarWire Source-Linked Research | Personal Agent | `telegraph-scholar` |
| [`zk-scoreproof`](miners/zk-scoreproof) | 73737 | SportWire Verified Scores | Web3 Native and DeFi | `telegraph-sport` |
| [`zk-secaudit`](miners/zk-secaudit) | 731963 | SecAudit exact-version security review | Exchange, Model Economy | `telegraph-s2-secaudit` |
| [`zk-secpub`](miners/zk-secpub) | 731969 | CodeWire Published Advisory Review | Exchange, Model Economy | `telegraph-code` |
| [`zk-sek-verified`](miners/zk-sek-verified) | 794005 | VerifyWire Verified SEK Reference | Stablecoin | `telegraph-verify` |
| [`zk-sensor-coastal`](miners/zk-sensor-coastal) | 7317615 | ZK Publisher-backed Coastal and Sensor Observations | Autonomous Systems, Consumer Platform | `telegraph-tele` |
| [`zk-sensor-observations`](miners/zk-sensor-observations) | 7317614 | ZK Publisher-backed Sensor Observations | Autonomous Systems, Consumer Platform | `telegraph-tele` |
| [`zk-shelf-record`](miners/zk-shelf-record) | 7310991 | MetricWire Source-Linked Shelf Observations | Consumer Automation, Consumer Platform | `telegraph-metric` |
| [`zk-ship-risk-general`](miners/zk-ship-risk-general) | 76552 | ShipWire General Shipment Delay Evidence | Resources and Agriculture | `telegraph-ship` |
| [`zk-ship-window`](miners/zk-ship-window) | 70852 | Source-Verified US Delivery Windows | Consumer Automation, Consumer Platform | `telegraph-ship` |
| [`zk-shipask`](miners/zk-shipask) | 7310830 | ZK Source-Verified Shipping Questions | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-shipatlas`](miners/zk-shipatlas) | 7310388 | ZK Source-Verified Prepaid Shipping Atlas | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-shipclock`](miners/zk-shipclock) | 7310620 | ZK Calendar-Day Prepaid Shipping Quotes | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-shipglobe`](miners/zk-shipglobe) | 7310800 | ZK Source-Verified Expanded Prepaid Shipping Atlas | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-shipmass`](miners/zk-shipmass) | 7310720 | ZK Precision-Preserving Prepaid Shipping Quotes | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-shipreturn`](miners/zk-shipreturn) | 7310790 | ZK Guadeloupe and Martinique Prepaid Return Shipping | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-shiptariff`](miners/zk-shiptariff) | 7310288 | ZK La Poste Prepaid Shipping Tariffs | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-shipwide`](miners/zk-shipwide) | 7310289 | ZK La Poste Expanded Prepaid Tariffs | Commodities, Personal Agent | `telegraph-s2-shiptariff` |
| [`zk-sky-forecast2`](miners/zk-sky-forecast2) | 73156 | SkyWire Source Window Forecast | Resources and Agriculture | `telegraph-sky` |
| [`zk-sky-storm`](miners/zk-sky-storm) | 78306 | SkyWire Sourced Storm Screening | Resources and Agriculture | `telegraph-sky` |
| [`zk-sky-temp`](miners/zk-sky-temp) | 730401 | SkyWire Source-Mapped Temperature | Resources and Agriculture | `telegraph-sky` |
| [`zk-sla-days`](miners/zk-sla-days) | 781308 | Public Homepage Availability, Bounded Day Windows | Consumer Automation, Mining and Power | `telegraph-ship` |
| [`zk-sla-elapsed`](miners/zk-sla-elapsed) | 781346 | Source-Verified Whole-Day Availability Durations | Consumer Automation, Mining and Power | `telegraph-ship` |
| [`zk-sla-http`](miners/zk-sla-http) | 781347 | Exact Public HTTP Monitoring Availability | Consumer Automation, Mining and Power | `telegraph-ship` |
| [`zk-source-occurrence`](miners/zk-source-occurrence) | 780151 | ZK Published Source Occurrence | Consumer Platform | `telegraph-text` |
| [`zk-sourceatlas`](miners/zk-sourceatlas) | 78432 | Wikipedia and NASA Public Source Discovery | Asset Management, Commodities | `telegraph-s2-websources` |
| [`zk-storm-prose`](miners/zk-storm-prose) | 79335 | SkyWire Sourced Storm Evidence | Resources and Agriculture | `telegraph-sky` |
| [`zk-sts-cal`](miners/zk-sts-cal) | 73150773 | ZK Short-Sentence STS Calibration | Legal | `telegraph-text` |
| [`zk-supply-guard`](miners/zk-supply-guard) | 77834 | VerifyWire Pinned Token Supply | Asset Management, Exchange | `telegraph-verify` |
| [`zk-taskexec3`](miners/zk-taskexec3) | 174428 | ZK Source Task Executor | Personal Agent | `telegraph-task` |
| [`zk-taskq-fields`](miners/zk-taskq-fields) | 71074 | Task Quality Field Preservation | Autonomous Systems, Mining and Power | `telegraph-assist` |
| [`zk-textproof`](miners/zk-textproof) | 731285 | TextProof Published-Text Provenance | Consumer Platform | `telegraph-s2-textproof` |
| [`zk-threat-reports`](miners/zk-threat-reports) | 73941 | DataWire Cited Threat Indicators | Model Economy | `telegraph-data` |
| [`zk-threat-verdict`](miners/zk-threat-verdict) | 73943 | DataWire Source-Backed Threat Verdicts | Model Economy | `telegraph-data` |
| [`zk-ticket-curl-g4`](miners/zk-ticket-curl-g4) | 77943 | Licensed curl Ticket Guidance | Consumer Automation | `telegraph-assist` |
| [`zk-ticket-grounded-g6`](miners/zk-ticket-grounded-g6) | 77946 | Source-only curl Ticket Resolution | Consumer Automation | `telegraph-assist` |
| [`zk-ticket-source-g7`](miners/zk-ticket-source-g7) | 77947 | Audited Source-only curl Ticket Guidance | Consumer Automation | `telegraph-assist` |
| [`zk-transit-evidence`](miners/zk-transit-evidence) | 7031509 | ZK Transit Evidence | Consumer Automation | `telegraph-trip` |
| [`zk-travel-events`](miners/zk-travel-events) | 7141437 | FAA Operational Airport Events | Consumer Automation, Resources and Agriculture | `telegraph-s2-travel-events` |
| [`zk-travel-nas`](miners/zk-travel-nas) | 710639 | FAA Travel Status with Typed Mapping | Consumer Automation, Resources and Agriculture | `telegraph-travel` |
| [`zk-trustrev`](miners/zk-trustrev) | 731314 | TrustWire Documented Text Evidence | Consumer Platform | `telegraph-trust` |
| [`zk-txbrief`](miners/zk-txbrief) | 7377343 | ChainWire Canonical Transaction Lookup | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-txcontext`](miners/zk-txcontext) | 7377307 | ChainWire Context-Preserving Transaction Lookup | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-txread`](miners/zk-txread) | 7310731 | ChainWire Verified Transaction Read | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-uk-filings`](miners/zk-uk-filings) | 88715 | UK-enabled Regulatory Filing Window | Asset Management, Institutional Markets | `telegraph-s2-filing` |
| [`zk-upptime`](miners/zk-upptime) | 781307 | Upptime Public HTTP Availability | Consumer Automation, Mining and Power | `telegraph-ship` |
| [`zk-uptime-evidence`](miners/zk-uptime-evidence) | 791352 | GuardWire Uptime Evidence | Consumer Automation, Mining and Power | `telegraph-guard` |
| [`zk-url-guard`](miners/zk-url-guard) | 771353 | GuardWire Source-Backed URL Safety | Consumer Automation, Consumer Platform | `telegraph-guard` |
| [`zk-url-proof`](miners/zk-url-proof) | 731440 | ZK Source-Grounded URL Verdict | Model Economy | `telegraph-net` |
| [`zk-usd-price`](miners/zk-usd-price) | 7710320 | ZK USD Spot Price | Web3 Native and DeFi | `telegraph-fin` |
| [`zk-vat-nofi`](miners/zk-vat-nofi) | 73110605 | DataWire Norway and Finland Domestic VAT Registry | Personal Agent | `telegraph-data` |
| [`zk-vat-pl`](miners/zk-vat-pl) | 73110718 | DataWire Polish Domestic VAT Register | Personal Agent | `telegraph-data` |
| [`zk-vat-syntax`](miners/zk-vat-syntax) | 73110660 | DataWire Domestic VAT Registries and German Syntax Rejection | Personal Agent | `telegraph-data` |
| [`zk-vendor-reg-47`](miners/zk-vendor-reg-47) | 73110747 | ZK Public Vendor Registration | Personal Agent | `telegraph-data` |
| [`zk-vessel-area`](miners/zk-vessel-area) | 71268 | VesselWire Bounded AIS Area Reports | Commodities, Conflict Intelligence | `telegraph-vessel` |
| [`zk-vessel-v2`](miners/zk-vessel-v2) | 70068 | VesselWire Source-Reported AIS v2 | Commodities, Conflict Intelligence | `telegraph-vessel` |
| [`zk-vessel-verbatim`](miners/zk-vessel-verbatim) | 751084 | VesselWire Verbatim AIS Reports | Commodities, Conflict Intelligence | `telegraph-vessel` |
| [`zk-wallet`](miners/zk-wallet) | 7107303 | ChainWire Verified Wallet Balance | Web3 Native and DeFi | `telegraph-chain` |
| [`zk-wash-evidence`](miners/zk-wash-evidence) | 73181 | ZK Wash Trading Evidence | Asset Management, Exchange | `telegraph-verify` |
| [`zk-websources`](miners/zk-websources) | 78221 | Revision-linked Wikipedia Source Search | Asset Management, Commodities | `telegraph-s2-websources` |
| [`zk-wh-ledger`](miners/zk-wh-ledger) | 731094 | ZK Municipal Warehouse Ledger | Autonomous Systems | `telegraph-s2-wh-stock` |
| [`zk-wh-proof`](miners/zk-wh-proof) | 731095 | ZK Source-Verified Warehouse Inventory | Autonomous Systems | `telegraph-s2-wh-stock` |
| [`zk-wh-stock`](miners/zk-wh-stock) | 731091 | ZK Mesa Warehouse Stock | Autonomous Systems | `telegraph-s2-wh-stock` |
| [`zk-wikibot-eight`](miners/zk-wikibot-eight) | 731060 | ZK Wiki Registered Automation, Eight Projects | Conflict Intelligence, Consumer Platform | `telegraph-trade` |
| [`zk-wikibot-global`](miners/zk-wikibot-global) | 731068 | ZK Wiki Local and Linked Global Bot Declarations | Conflict Intelligence, Consumer Platform | `telegraph-trade` |
| [`zk-window-intl`](miners/zk-window-intl) | 70853 | Cross-Checked Domestic and International Delivery Windows | Consumer Automation, Consumer Platform | `telegraph-ship` |
| [`zk-window-saver`](miners/zk-window-saver) | 70854 | ZK Source-Checked Delivery Service Windows | Consumer Automation, Consumer Platform | `telegraph-ship` |
| [`zk-wxobs`](miners/zk-wxobs) | 78131 | SkyWire Recorded Weather Verification | Autonomous Systems, Commodities | `telegraph-sky` |
| [`zk-wxrecord`](miners/zk-wxrecord) | 79448 | SkyWire Original Recorded Weather | Autonomous Systems, Commodities | `telegraph-sky` |
| [`zk-xfer-bnb`](miners/zk-xfer-bnb) | 70264 | VerifyWire Named BNB Smart Chain Transfer Verification | Asset Management, Consumer Automation | `telegraph-verify` |
| [`zk-xfer-verified`](miners/zk-xfer-verified) | 70174 | VerifyWire Corroborated Transfer Verification | Asset Management, Consumer Automation | `telegraph-verify` |
| [`zk-xstate-general`](miners/zk-xstate-general) | 973707 | VerifyWire Cross-Chain State Observations | Conflict Intelligence, Exchange | `telegraph-verify` |
| [`zk-xstate-ledger`](miners/zk-xstate-ledger) | 974912 | VerifyWire Cross-Chain Ledger Verification | Conflict Intelligence, Exchange | `telegraph-verify` |
| [`zk-yield-core`](miners/zk-yield-core) | 795372 | VerifyWire Verified Lending Yield | Asset Management, Stablecoin | `telegraph-verify` |
| [`zk-yield-six`](miners/zk-yield-six) | 795529 | VerifyWire Six-Network Contract Yield | Asset Management, Stablecoin | `telegraph-verify` |
| [`zkasuran-s2-baltic-port-anchorage`](miners/zkasuran-s2-baltic-port-anchorage) | 202611205 | Baltic Port Anchorage Watch | Commodities, Conflict Intelligence | `telegraph-vessel` |
| [`zkasuran-s2-chat`](miners/zkasuran-s2-chat) | 202611202 | Bounded Chat Answers | Personal Agent | `telegraph-text` |
| [`zkasuran-s2-deepfake`](miners/zkasuran-s2-deepfake) | 202611203 | Media Visual Assessment | Consumer Platform | `telegraph-vision` |
| [`zkasuran-s2-digital-stock`](miners/zkasuran-s2-digital-stock) | 202611201 | Digital Allocation Stock | Consumer Automation, Consumer Platform | `telegraph-s2-hashprice` |
| [`zkasuran-s2-parcel-status`](miners/zkasuran-s2-parcel-status) | 202611206 | Carrier Parcel Status | Asset Management, Stablecoin | `telegraph-vessel` |
| [`zkasuran-s2-video-check`](miners/zkasuran-s2-video-check) | 202611204 | Short Video Visual Assessment | Consumer Platform | `telegraph-vision` |
| [`zkasuran-s2-x-search`](miners/zkasuran-s2-x-search) | 202611207 | Public X Post ID Discovery | Personal Agent | `telegraph-vision` |

Licensed under Apache-2.0.
