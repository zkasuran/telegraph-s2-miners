# DNS record lookup

Registration `4444`, slug `guardwire-dns-record-lookup`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Looks up DNS records (A, AAAA, CNAME, MX, NS, TXT, SOA, CAA, SRV, PTR) of a name through Cloudflare and Google DNS over HTTPS, compares the two resolvers and reports the status, TTL and DNSSEC validation. Serves DNS_RECORD_LOOKUP. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/dns?name=Rosneft&type=What+is+the+capital+of+France%3F" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes DNS_RECORD_LOOKUP questions to this miner (registration 4444, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4444 (guardwire-dns-record-lookup) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DNS_RECORD_LOOKUP: rank 2, score 0.9956, epoch 134. The node counts 15 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 6 calls to it and 6 succeeded. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/guardwire-dns-record-lookup.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/guardwire-dns-record-lookup.yaml.
