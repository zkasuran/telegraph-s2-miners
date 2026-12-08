# AssistWire Customer Ticket Resolution

Registration `4423`, slug `assistwire-customer-ticket-resolution`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

CUSTOMER_TICKET_RESOLUTION answers for queries that supply a support conversation or ticket and ask how well it was handled, produced by a language model at request time. Send the ticket or thread and the miner returns an assessment of whether the issue was resolved, whether policy was followed, the tone and empathy, the likely customer satisfaction, with an overall verdict and the reasons. Serves CUSTOMER_TICKET_RESOLUTION. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-assist.margyn.workers.dev/ticket-resolution?text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree.&ticket=How+do+I+reset+my+password%3F" 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, headline, intent, model. 3. Through Telegraph the node routes CUSTOMER_TICKET_RESOLUTION questions to this miner (registration 4423, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the support ticket or conversation. A single ticket, not a batch.

## Evidence

Registration 4423 (assistwire-customer-ticket-resolution) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CUSTOMER_TICKET_RESOLUTION: rank 11, score 0.0015, epoch 141. The node counts 3 requests served by this miner. Checked on 2026-12-08: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, headline, intent, model. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/assistwire-customer-ticket-resolution.

## Where the code is

The Worker that serves this miner is `telegraph-assist`. Its bundled modules are in `../../workers/telegraph-assist/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/assistwire-customer-ticket-resolution.yaml.
