# Source-only curl Ticket Resolution

Registration `77946`, slug `zk-ticket-grounded-g6`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Finds verbatim published guidance for 24 reviewed curl/libcurl FAQ headings. Generic headings need a curl: product prefix. Short option letter case is significant. Unmatched tickets return resolved=false with an empty resolution, steps and sources: no verified fix was found in this documentation snapshot. Found guidance does not verify that a customer applied it or recovered. Serves CUSTOMER_TICKET_RESOLUTION. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-assist.margyn.workers.dev/ticket-resolution?ticket=How+do+I+reset+my+password%3F" 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, headline, intent, model. 3. Through Telegraph the node routes CUSTOMER_TICKET_RESOLUTION questions to this miner (registration 77946, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 77946 (zk-ticket-grounded-g6) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CUSTOMER_TICKET_RESOLUTION: rank 4, score 0.3359, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, headline, intent, model. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-ticket-grounded-g6.

## Where the code is

The Worker that serves this miner is `telegraph-assist`. Its bundled modules are in `../../workers/telegraph-assist/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/28afd55de362ebf2837071c8c0d8ccad9ff45686/s2/zk-ticket-grounded-g6.yaml.
