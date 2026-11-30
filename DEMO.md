# Demo walkthrough

Captured live on 2026-11-30 17:10 UTC. Each call below was made against the public miner endpoint with plain curl. No key or account is needed.

This page is the written equivalent of a screen recording: the real input, the real result and how the Telegraph node sees the same miner.

## How the miners fit together

- 400 miners are registered on the Telegraph devnode (Ethereum Sepolia testnet) from one wallet, `0x8b22...5287`.
- 396 of them run as Cloudflare Workers (89 Workers). The Worker bundles are in `workers/`. The other four use public beacon APIs or a Vercel app.
- The node routes a question to the best-ranked miner for the intent and records its score. Each miner folder in `miners/` carries the descriptor and a short README.

## Calls

### Sanctions Name Evidence (`zk-sanctions`)

Intent: SANCTIONS_SCREENING_MATCH: rank 5, score 0.1635, epoch 87.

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

### NewsWire News Search (`newswire-search`)

Intent: NEWS_SEARCH: rank 3, score 0.169, epoch 87.

Request:

```bash
curl "https://telegraph-news.margyn.workers.dev/news?query=climate+change"
```

Result: HTTP 200 in 18.3 s.

<!-- voice-gate:off -->
```json
{
 "intent": "NEWS_SEARCH_GENERAL",
 "query": "climate change",
 "answer": "Dated reports matching \"climate change\" from the checked publishers:\n[1] GOV.UK; published 2026-11-30T16:28:22.000Z: \"Tens of thousands of clean energy roles for British NEETs\". Background mention. Publisher excerpt: \"The commitments made today prove that the transition to clean energy is not only about tackling climate change, but creating good opportunities across the country.\"\n[2] GOV.UK; published 2026-11-30T10:50:58.000Z: \"Lisa Tennant appointed as Environment Agency Chair\". Background mention. Publisher excerpt: \"With climate change bringing more flooding and drought, and the public expecting cleaner
 ... (shortened)
```
<!-- voice-gate:on -->

### ZK Verbatim QA Proof Candidate (`zk-qa-proof`)

Intent: QUESTION_ANSWERING: rank 12, score 0, epoch 88.

Request:

```bash
curl "https://telegraph-text.margyn.workers.dev/answer?question=What+is+the+capital+of+France%3F"
```

Result: HTTP 200 in 1.1 s.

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

Intent: URL_SAFE: rank 3, score 0.1368, epoch 87.

Request:

```bash
curl "https://telegraph-guard.margyn.workers.dev/url-safe?url=https%3A%2F%2Fexample.com"
```

Result: HTTP 200 in 3.4 s.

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

Intent: DOCUMENT_AUTHENTICITY: rank 6, score 0.1803, epoch 87.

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

Intent: WEB_SEARCH: rank 4, score 0.1706, epoch 87.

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
 "answer": "[1] Climate change\nPresent-day climate change includes both global warming—the ongoing increase in global average temperature—and its wider effects on Earth's climate system. In a broader sense, climate change also includes previous long-term changes to Earth's climate.\nSource: https://en.wikipedia.org/wiki/Climate_change\nRevision: https://en.wikipedia.org/w/index.php?title=Climate%20change&oldid=1387329611\n\n[2] United Nations Climate Change Conference\nThe United Nations Climate Change Conferences are yearly conferences held as part of the United Nations Framew
 ... (shortened)
```
<!-- voice-gate:on -->

### ZK Transit Evidence (`zk-transit-evidence`)

Intent: TRAVEL_TRANSIT_LOCK: rank 1, score 0.2004, epoch 87.

Request:

```bash
curl "https://telegraph-trip.margyn.workers.dev/transit-lock?booking=JFK+to+LAX"
```

Result: HTTP 200 in 0.7 s.

<!-- voice-gate:off -->
```json
{
 "intent": "TRAVEL_TRANSIT_LOCK_GENERAL",
 "route": "JFK to LAX",
 "locked": null,
 "price": null,
 "currency": null,
 "expires_at": null,
 "verdict": "Insufficient information",
 "status": "unverified",
 "confidence": 0,
 "summary": "Insufficient information. This service has no authenticated reservation record for this reference; whether the fare, seat or booking is locked, its price and its expiry remain unverified. Airport METAR observations: KJFK VFR at 2026-11-30T16:51:00.000Z; KLAX IFR at 2026-11-30T16:53:00.000Z. Airport weather does not confirm a booking or guarantee a connection.",
 "reason": "Insufficient information. This service has no authenticated reservation record for this
 ... (shortened)
```
<!-- voice-gate:on -->

### Source-Verified US Delivery Windows (`zk-ship-window`)

Intent: DELIVERY_WINDOW_VERIFY: rank 1, score 0.195, epoch 85.

Request:

```bash
curl "https://telegraph-ship.margyn.workers.dev/delivery-window-verify?carrier=Chunghwa+Post&route=Boston%2C+MA%2C+USA+to+New+York%2C+NY%2C+USA"
```

Result: HTTP 200 in 0.3 s.

<!-- voice-gate:off -->
```json
{
 "answer": "Chunghwa Post delivery window for Boston, MA, USA to New York, NY, USA: Insufficient information. This miner has no independently cross-checked business-day window for the requested carrier/service. A window from FedEx Ground or UPS would describe a different service and cannot verify this request. No route-specific transit time or delivery commitment has been verified. Verification requires an applicable carrier quote for the exact origin/destination postal codes and shipping date, including any supplied qualifications.",
 "intent": "DELIVERY_WINDOW_VERIFY_GENERAL",
 "carrier": "Chunghwa Post",
 "route": "Boston, MA, USA to New York, NY, USA",
 "verdict": "Insufficient informa
 ... (shortened)
```
<!-- voice-gate:on -->

## Repeat it

1. Pick any miner folder in `miners/`. The README there has the sample request.
2. Run the curl line and compare the fields with `descriptor.yaml`.
3. To see how the node scores it, open https://devnode.telegraphprotocol.com/api/miners and find the slug. The record lists the intent, the epoch, the rank and the score.

## Limits

- Everything is on a testnet. No production or paying-customer claim is made.
- Nine miners have a known issue, stated in their own README: six sanctions miners wait for a data rebuild, one Vercel deployment is disabled by its host, one route is not mapped yet and one calls NVD without a key.
- The mission each miner serves is matched from the official mission list when the intent is listed. It is marked as a closest fit when it is not.
