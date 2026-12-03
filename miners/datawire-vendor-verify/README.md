# DataWire Vendor Verify

Registration `4474`, slug `datawire-vendor-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verify a vendor is a real, active, non-sanctioned legal entity, read live at request time. A legal name or a Legal Entity Identifier is resolved against the Global LEI Index for its registered identity, entity status and LEI registration status, then the resolved legal name is screened against the US Treasury OFAC Specially Designated Nationals list. Serves VENDOR_VERIFY. Mission fit: Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-data.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes VENDOR_VERIFY questions to this miner (registration 4474, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: name is a vendor legal name and lei is a 20 character Legal Entity Identifier. A whole question is accepted too.

## Evidence

Registration 4474 (datawire-vendor-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VENDOR_VERIFY: rank 10, score 0.0003, epoch 108. The node counts 1 requests served by this miner. Checked on 2026-12-03: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/datawire-vendor-verify.

## Where the code is

The Worker that serves this miner is `telegraph-data`. Its bundled modules are in `../../workers/telegraph-data/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/datawire-vendor-verify.yaml.
