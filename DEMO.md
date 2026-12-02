# Demo walkthrough

Captured live on 2026-12-02 15:52 UTC. Each call below was made against the public miner endpoint with plain curl. No key or account is needed.

This page is the written equivalent of a screen recording: the real input, the real result and how the Telegraph node sees the same miner.

## How the miners fit together

- 413 miners are registered on the Telegraph devnode (Ethereum Sepolia testnet) from one wallet, `0x8b22...5287`. 400 are listed in `miners/` and submitted one by one. The others are tie-break aliases and single-source miners, documented in `aliases/` and `mix/`.
- 396 of the listed miners run as Cloudflare Workers (89 Workers). The Worker bundles are in `workers/`. The other 4 use public beacon APIs or a Vercel app.
- The node routes a question to the best-ranked miner for the intent and records its score. Each miner folder in `miners/` carries the descriptor and a short README.

## Calls

### GasWire EVM Fee Oracle (`gaswire-evm-fees`)

Intent: GAS_PRICE: rank 9, score 0.0778, epoch 102.

Request:

```bash
curl "https://telegraph-gas.margyn.workers.dev/gas?network=ethereum"
```

Result: HTTP 200 in 1.0 s.

<!-- voice-gate:off -->
```json
{
 "answer": "Current gas price on Ethereum: 0.17438087 gwei (174380870 wei per gas). Source: https://rpc.mevblocker.io; observed 2026-12-02T15:52:24.443Z.",
 "chain": "ethereum",
 "network": "ethereum",
 "chain_id": 1,
 "gas_price_gwei": 0.17438087,
 "gas_price_wei": "174380870",
 "as_of": "2026-12-02T15:52:24.443Z",
 "source": "https://rpc.mevblocker.io",
 "head_block": 26543451,
 "head_hash": "0xa4be31248540017db52c32518b7e5951b8a2006f9639dde8b6308c4743ea6f4d",
 "head_as_of": "2026-12-02T15:52:11.000Z",
 "head_base_fee_gwei": 0.174377272,
 "base_fee_gwei": 0.174377272,
 "next_base_fee_gwei": 0.181183804,
 "priority_fee_gwei": 0.052303818,
 "priority_fee_method": "Median of per-block 50th-
 ... (shortened)
```
<!-- voice-gate:on -->

### Sanctions Name Evidence (`zk-sanctions`)

Intent: SANCTIONS_SCREENING_MATCH: rank 5, score 0.7209, epoch 102.

Request:

```bash
curl "https://telegraph-s2-sanctions.margyn.workers.dev/screen?name=Rosneft"
```

Result: HTTP 200 in 0.6 s.

<!-- voice-gate:off -->
```json
{
 "name": "Rosneft",
 "matched": true,
 "match_score": 1,
 "summary": "Rosneft: sanctions-list name match, OFAC SDN, entry 17022 (published 2026-11-09). Listed name: OPEN JOINT-STOCK COMPANY ROSNEFT OIL COMPANY. Programs/regimes: UKRAINE-EO13662; RUSSIA-EO14024. Matched published name: ROSNEFT. Similarity 1.000000 by normalized_exact; not confirmed identity. Source: https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.XML. 4 listed records match this name; review identifiers for each. Records are not merged into one identity.",
 "lists": [
  "OFAC SDN",
  "OFAC Consolidated (non-SDN)",
  "UK Sanctions List (entities only)",
  "Canada autonomous sanctions (entities
 ... (shortened)
```
<!-- voice-gate:on -->

### ChainWire Verified Transaction Read (`zk-txread`)

Intent: ONCHAIN_TX_LOOKUP: rank 7, score 0.1164, epoch 102.

Request:

```bash
curl "https://telegraph-chain.margyn.workers.dev/tx?tx_hash=0xb7e643e097101f2e7364c26f08dd8c5c642e2de47707596de348dd312cf0b1b6&chain=ethereum"
```

Result: HTTP 200 in 6.9 s.

<!-- voice-gate:off -->
```json
{
 "block_number": 19996160,
 "status": "confirmed",
 "tx_hash": "0xb7e643e097101f2e7364c26f08dd8c5c642e2de47707596de348dd312cf0b1b6",
 "chain": "ethereum",
 "from": "0x77ad3a15b78101883af36ad4a875e17c86ac65d1",
 "to": "0x00000000a991c429ee2ec6df19d40fe0c80088b8",
 "value_eth": 6.466251e-12,
 "summary": "Ethereum transaction 0xb7e643e097101f2e7364c26f08dd8c5c642e2de47707596de348dd312cf0b1b6 is confirmed in block 19996160; receipt execution succeeded; sender 0x77ad3a15b78101883af36ad4a875e17c86ac65d1; recipient 0x00000000a991c429ee2ec6df19d40fe0c80088b8; top-level native value transferred 0.000000000006466251 ETH, excluding fees and internal transfers; gas used 112598; receipt-accounted fee 0
 ... (shortened)
```
<!-- voice-gate:on -->

### NewsWire News Search (`newswire-search`)

Intent: NEWS_SEARCH: rank 9, score 0.2907, epoch 102.

Request:

```bash
curl "https://telegraph-news.margyn.workers.dev/news?query=climate+change"
```

Result: HTTP 200 in 2.7 s.

<!-- voice-gate:off -->
```json
{
 "intent": "NEWS_SEARCH_GENERAL",
 "query": "climate change",
 "answer": "Dated reports matching \"climate change\" from the checked publishers:\n[1] European Commission; published 2026-11-22T23:00:00.000Z: \"EU stood firm for ambition and implementation at COP31\". Publisher excerpt: \"European Commission Joint press release Antalya, 23 Nov 2026 Yesterday at the COP31 UN Climate Change Conference in Antalya, the European Union and all 27 Member States in unity showed the world their firm stance to limit global warming through the Paris Agreement and their determination to implement climate commitments already made among global partners.\"\n[2] Global Voices; published 2026-12-01T13:25:43.
 ... (shortened)
```
<!-- voice-gate:on -->

### ZK Verbatim QA Proof Candidate (`zk-qa-proof`)

Intent: QUESTION_ANSWERING: rank 2, score 0.8973, epoch 102.

Request:

```bash
curl "https://telegraph-text.margyn.workers.dev/answer?question=What+is+the+capital+of+France%3F"
```

Result: HTTP 200 in 0.3 s.

<!-- voice-gate:off -->
```json
{
 "intent": "QUESTION_ANSWERING_GENERAL",
 "answer": "Paris",
 "summary": "Paris\n\nThe World Bank country metadata lists this capital for France.\nSource: https://api.worldbank.org/v2/country/FRA?format=json\nAttribution: The World Bank: Country API metadata: The World Bank.\nLicense: CC BY 4.0; additional dataset terms: https://data.worldbank.org/summary-terms-of-use",
 "verdict": "source_claim",
 "method": "exact_country_name_and_capitalCity",
 "generated": false,
 "model": "none (World Bank structured-source retrieval)",
 "country": "France",
 "country_id": "FRA",
 "source": "https://api.worldbank.org/v2/country/FRA?format=json",
 "source_receipt": {
  "url": "https://api.worldbank.org/
 ... (shortened)
```
<!-- voice-gate:on -->

### GuardWire Source-Backed URL Safety (`zk-url-guard`)

Intent: URL_SAFE: rank 4, score 0.4047, epoch 102.

Request:

```bash
curl "https://telegraph-guard.margyn.workers.dev/url-safe?url=https%3A%2F%2Fexample.com"
```

Result: HTTP 200 in 1.0 s.

<!-- voice-gate:off -->
```json
{
 "answer": "Unknown: 0 detections for example.com in 4 responding sources (CERT Polska Warning List; Cloudflare security DNS; Quad9 threat-blocking DNS; PhishDestroy curated Primary phishing list); a manual-redirect GET returned HTTP 200 over HTTPS. Hostname checks cannot prove an unlisted page safe or rule out exact-path threats.",
 "url": "https://example.com/",
 "verdict": "Unknown",
 "detections": 0,
 "summary": "Unknown: 0 detections for example.com in 4 responding sources (CERT Polska Warning List; Cloudflare security DNS; Quad9 threat-blocking DNS; PhishDestroy curated Primary phishing list); a manual-redirect GET returned HTTP 200 over HTTPS. Hostname checks cannot prove an unliste
 ... (shortened)
```
<!-- voice-gate:on -->

### ZK Public Document Provenance V4 (`zk-docref4`)

Intent: DOCUMENT_AUTHENTICITY: rank 3, score 0.8968, epoch 102.

Request:

```bash
curl "https://telegraph-fact.margyn.workers.dev/document-authenticity?document=Invoice+1001+from+Acme+Ltd+for+250+USD+dated+2026-01-05."
```

Result: HTTP 200 in 0.3 s.

<!-- voice-gate:off -->
```json
{
 "document": "Invoice 1001 from Acme Ltd for 250 USD dated 2026-01-05.",
 "verdict": "Inconclusive",
 "summary": "Inconclusive. No complete supported source claim was supplied. Provide a DOI or supported HTTPS source link, an explicit JSON metadata/transcription claim, or a complete sentence stating that the article/document at a source URL is titled a quoted title, or that the official document was published on an ISO date or contains a quoted passage. Broader prose, scientific truth and legal compliance have not been verified. Document-byte authenticity has not been established.",
 "evidence": [],
 "intent": "DOCUMENT_AUTHENTICITY_GENERAL",
 "retrieval_version": "document-public-evidence
 ... (shortened)
```
<!-- voice-gate:on -->

### Wikipedia and NASA Public Source Discovery (`zk-sourceatlas`)

Intent: WEB_SEARCH: rank 21, score 0, epoch 102.

Request:

```bash
curl "https://telegraph-s2-websources.margyn.workers.dev/web-search?query=climate+change"
```

Result: HTTP 200 in 0.9 s.

<!-- voice-gate:off -->
```json
{
 "intent": "WEB_SEARCH_GENERAL",
 "status": "ok",
 "query": "climate change",
 "search_query": "climate change",
 "answer": "[1] Climate change\nPresent-day climate change includes both global warming—the ongoing increase in global average temperature—and its wider effects on Earth's climate system. In a broader sense, climate change also includes previous long-term changes to Earth's climate.\nSource: https://en.wikipedia.org/wiki/Climate_change\nRevision: https://en.wikipedia.org/w/index.php?title=Climate%20change&oldid=1387329611\n\n[2] United Nations Climate Change Conference\nThe United Nations Climate Change Conferences are yearly conferences held as part of the United Nations Framew
 ... (shortened)
```
<!-- voice-gate:on -->

## Repeat it

1. Pick any miner folder in `miners/`. The README there has the sample request.
2. Run the curl line and compare the fields with `descriptor.yaml`.
3. To see how the node scores it, open https://devnode.telegraphprotocol.com/api/miners and find the slug. The record lists the intent, the epoch, the rank and the score.

## Limits

- Everything is on a testnet. No production or paying-customer claim is made.
- 11 miners have a known issue, stated in their own README and in the status block of the main README. A few miner-intent pairs are offline or disqualified on the node today: the status block names them.
- The mission each miner serves is matched from the official mission list when the intent is listed. It is marked as a closest fit when it is not.
