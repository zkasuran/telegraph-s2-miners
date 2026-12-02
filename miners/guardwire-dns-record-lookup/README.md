# GuardWire DNS Record Lookup

Registration `4444`, slug `guardwire-dns-record-lookup`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

DNS records for a name, read live over DNS-over-HTTPS at request time. It resolves the record type asked (A, AAAA, MX, TXT, NS, CNAME, SOA, CAA, SRV or PTR, default A) through Cloudflare 1.1.1.1 with Google dns.google as the fallback, then returns the values and their count in one sentence. Answers the DNS_RECORD_LOOKUP intent. No API key, nothing cached that can go stale. Serves DNS_RECORD_LOOKUP. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-guard.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes DNS_RECORD_LOOKUP questions to this miner (registration 4444, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: name is a domain such as example.com or github.com. A full URL or a whole question is accepted too, the name is read from it. type is a record type such as A, AAAA, MX, TXT, NS or CNAME.

## Evidence

Registration 4444 (guardwire-dns-record-lookup) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DNS_RECORD_LOOKUP: rank 3, score 0.1843, epoch 104. The node counts 15 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 6 calls to it and 6 succeeded. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/guardwire-dns-record-lookup.

## Where the code is

The Worker that serves this miner is `telegraph-guard`. Its bundled modules are in `../../workers/telegraph-guard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/guardwire-dns-record-lookup.yaml.
