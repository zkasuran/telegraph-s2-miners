# Licensed curl Ticket Guidance

Registration `77943`, slug `zk-ticket-curl-g4`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Finds published guidance for 24 reviewed curl/libcurl FAQ topics and returns verbatim licensed documentation with source URLs. Accepts an exact FAQ heading, with a curl: product prefix for headings that do not identify curl or libcurl. resolved means documented guidance was found, not verified customer recovery. Serves CUSTOMER_TICKET_RESOLUTION. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-assist.margyn.workers.dev/ticket-resolution?ticket=How+do+I+reset+my+password%3F" 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, headline, intent, model. 3. Through Telegraph the node routes CUSTOMER_TICKET_RESOLUTION questions to this miner (registration 77943, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 77943 (zk-ticket-curl-g4) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CUSTOMER_TICKET_RESOLUTION: rank 7, score 0.2824, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, headline, intent, model. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-ticket-curl-g4.

## Where the code is

The Worker that serves this miner is `telegraph-assist`. Its bundled modules are in `../../workers/telegraph-assist/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/eadf8b60bc758d2d51c23bd7d194c4bc76bb1364/s2/zk-ticket-curl-g4.yaml.
