# Audited Source-only curl Ticket Guidance

Registration `77947`, slug `zk-ticket-source-g7`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Finds verbatim licensed guidance for 24 exact reviewed curl/libcurl FAQ headings. Generic headings require curl: context; short option letter case is significant. Unmatched tickets receive resolved=false and empty resolution, steps and sources, without model generation. Found guidance is not evidence of customer recovery. Does not resolve arbitrary account, billing or non-curl tickets. Serves CUSTOMER_TICKET_RESOLUTION. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-assist.margyn.workers.dev/ticket-resolution?ticket=How+do+I+reset+my+password%3F" 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, headline, intent, model. 3. Through Telegraph the node routes CUSTOMER_TICKET_RESOLUTION questions to this miner (registration 77947, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 77947 (zk-ticket-source-g7) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CUSTOMER_TICKET_RESOLUTION: rank 2, score 0.3712, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, headline, intent, model. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-ticket-source-g7.

## Where the code is

The Worker that serves this miner is `telegraph-assist`. Its bundled modules are in `../../workers/telegraph-assist/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/af20d56375972a4720142a714baf8066f426390f/s2/zk-ticket-source-g7.yaml.
