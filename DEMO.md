# Demo walkthrough

Captured live on 2026-12-03 03:42 UTC. Each call below was made against the public miner endpoint with plain curl. No key or account is needed.

This page is the written equivalent of a screen recording: the real input, the real result and how the Telegraph node sees the same miner.

## How the miners fit together

- 413 miners are registered on the Telegraph devnode (Ethereum Sepolia testnet) from one wallet, `0x8b22...5287`. All of them are listed in `miners/` and submitted. 13 of them are tie-break aliases and single-source miners, described in `aliases/` and `mix/`.
- 403 of the listed miners run as Cloudflare Workers (89 Workers). The Worker bundles are in `workers/`. The other 10 use public beacon APIs or a Vercel app.
- The node routes a question to the best-ranked miner for the intent and records its score. Each miner folder in `miners/` carries the descriptor and a short README.

## Calls

### GasWire EVM Fee Oracle (`gaswire-evm-fees`)

Intent: GAS_PRICE: rank 2, score 0.9163, epoch 106.

Request:

```bash
curl "https://telegraph-gas.margyn.workers.dev/gas?network=ethereum"
```

Result: HTTP 200 in 0.9 s.

<!-- voice-gate:off -->
```json
{
 "answer": "Current gas price on Ethereum: 0.048481555 gwei (48481555 wei per gas). Source: https://rpc.mevblocker.io; observed 2026-12-03T03:42:38.551Z.",
 "chain": "ethereum",
 "network": "ethereum",
 "chain_id": 1,
 "gas_price_gwei": 0.048481555,
 "gas_price_wei": "48481555",
 "as_of": "2026-12-03T03:42:38.551Z",
 "source": "https://rpc.mevblocker.io",
 "head_block": 26546992,
 "head_hash": "0x4b23bf4bf607d1a54e9034a4ca33fa03c92717d67a0a853a1c06f1c5de0d13eb",
 "head_as_of": "2026-12-03T03:42:35.000Z",
 "head_base_fee_gwei": 0.048478809,
 "base_fee_gwei": 0.048478809,
 "next_base_fee_gwei": 0.054514799,
 "priority_fee_gwei": 0.022158377,
 "priority_fee_method": "Median of per-block 50th-
 ... (shortened)
```
<!-- voice-gate:on -->

### Sanctions Name Evidence (`zk-sanctions`)

Intent: SANCTIONS_SCREENING_MATCH: rank 8, score 0.6375, epoch 106.

Request:

```bash
curl "https://telegraph-s2-sanctions.margyn.workers.dev/screen?name=Rosneft"
```

Result: HTTP 200 in 0.9 s.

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

Intent: ONCHAIN_TX_LOOKUP: rank 7, score 0.1088, epoch 105.

Request:

```bash
curl "https://telegraph-chain.margyn.workers.dev/tx?tx_hash=0xb7e643e097101f2e7364c26f08dd8c5c642e2de47707596de348dd312cf0b1b6&chain=ethereum"
```

Result: HTTP 200 in 3.3 s.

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

Intent: NEWS_SEARCH: rank 2, score 0.927, epoch 106.

Request:

```bash
curl "https://telegraph-news.margyn.workers.dev/news?query=climate+change"
```

Result: HTTP 200 in 9.6 s.

<!-- voice-gate:off -->
```json
{
 "intent": "NEWS_SEARCH_GENERAL",
 "query": "climate change",
 "answer": "Dated reports matching \"climate change\" from the checked publishers:\n[1] Global Voices; published 2026-12-01T13:25:43.000Z: \"COP 31 was a flop — so where do Small Island Developing States go from here?\". Background mention. Publisher excerpt: \"With these words, uttered at 7:33 p.m. on November 22, 2026, in Antalya, Murat Kurum — Turkey’s minister of environment, urbanisation and climate change, and president of the 2026 United Nations Climate Change Conference — closed the final session of the longest-running Conference of Parties (COP 31) .\"\n[2] GOV.UK; published 2026-11-30T17:20:00.000Z: \"Education Secreta
 ... (shortened)
```
<!-- voice-gate:on -->

### ZK Verbatim QA Proof Candidate (`zk-qa-proof`)

Intent: QUESTION_ANSWERING: rank 4, score 0.7432, epoch 106.

Request:

```bash
curl "https://telegraph-text.margyn.workers.dev/answer?question=What+is+the+capital+of+France%3F"
```

Result: HTTP 200 in 0.6 s.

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

Intent: URL_SAFE: rank 5, score 0.3189, epoch 106.

Request:

```bash
curl "https://telegraph-guard.margyn.workers.dev/url-safe?url=https%3A%2F%2Fexample.com"
```

Result: HTTP 200 in 2.2 s.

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

### Wikipedia and NASA Public Source Discovery (`zk-sourceatlas`)

Intent: WEB_SEARCH: rank 10, score 0.1211, epoch 106.

Request:

```bash
curl "https://telegraph-s2-websources.margyn.workers.dev/web-search?query=climate+change"
```

Result: HTTP 200 in 0.8 s.

<!-- voice-gate:off -->
```json
{
 "intent": "WEB_SEARCH_GENERAL",
 "status": "ok",
 "query": "climate change",
 "search_query": "climate change",
 "answer": "[1] Climate change\nPresent-day climate change includes both global warming—the ongoing increase in global average temperature—and its wider effects on Earth's climate system. In a broader sense, climate change also includes previous long-term changes to Earth's climate.\nSource: https://en.wikipedia.org/wiki/Climate_change\nRevision: https://en.wikipedia.org/w/index.php?title=Climate%20change&oldid=1387329611\n\n[2] Climate change denial\nClimate change denial (also global warming denial) is a form of science denial characterized by rejecting, refusing to acknowledg
 ... (shortened)
```
<!-- voice-gate:on -->

### Media Evidence Image (`zk-media-image`)

Intent: IMAGE_VERIFICATION: rank 1, score 0.7596, epoch 106.

Request:

```bash
curl "https://telegraph-s2-media.margyn.workers.dev/image?image_url=https%3A%2F%2Fupload.wikimedia.org%2Fwikipedia%2Fcommons%2Fthumb%2F4%2F47%2FPNG_transparency_demonstration_1.png%2F280px-PNG_transparency_demonstration_1.png"
```

Result: HTTP 200 in 0.4 s.

<!-- voice-gate:off -->
```json
{
 "verdict": "Inconclusive",
 "confidence": 0,
 "summary": "Inconclusive: Source returned HTTP 400; redirects and partial responses are not accepted.",
 "as_of": "2026-12-03T03:43:16.776Z",
 "evidence": [
  {
   "type": "retrieval",
   "state": "FAILED",
   "stage": "HTTP_STATUS",
   "source_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/PNG_transparency_demonstration_1.png/280px-PNG_transparency_demonstration_1.png",
   "method": "GET",
   "upstream_status": 400,
   "upstream_content_type": "text/html; charset=utf-8",
   "upstream_declared_content_length": "3267",
   "reason": "Source returned HTTP 400; redirects and partial responses are not accepted.",
   "fetched_at":
 ... (shortened)
```
<!-- voice-gate:on -->

## Repeat it

1. Pick any miner folder in `miners/`. The README there has the sample request.
2. Run the curl line and compare the fields with `descriptor.yaml`.
3. To see how the node scores it, open https://devnode.telegraphprotocol.com/api/miners and find the slug. The record lists the intent, the epoch, the rank and the score.

## Limits

- Everything is on a testnet. No production or paying-customer claim is made.
- 9 miners have a known issue, stated in their own README and in the status block of the main README. A few miner-intent pairs are offline or disqualified on the node today: the status block names them.
- The mission each miner serves is matched from the official mission list when the intent is listed. It is marked as a closest fit when it is not.
