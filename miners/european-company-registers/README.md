# Company register lookup

Registration `6370`, slug `european-company-registers`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Looks up a company in the Norwegian Brønnøysund register, the French SIRENE directory, the Finnish Trade Register or the Czech ARES register. Other jurisdictions are read from the GLEIF Global LEI Index. It returns the legal name, registration number, active status, registered address and incorporation date. Serves CORPORATE_REGISTRY_LOOKUP. Mission fit: Asset Management, Commodities, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers-p2.vercel.app/registry?company=Apple+Inc&jurisdiction=GB&prompt=Write+one+short+sentence+about+rain.&query=climate+change" 2. Expect HTTP 200 and JSON with fields active, ai_generated, answer, as_of, confidence, found. 3. Through Telegraph the node routes CORPORATE_REGISTRY_LOOKUP questions to this miner (registration 6370, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6370 (european-company-registers) is active on the Telegraph devnode since 2026-12-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CORPORATE_REGISTRY_LOOKUP: rank 17, score 0.0131, epoch 208. The node counts 1 requests served by this miner. Checked on 2026-12-17: the access link returns HTTP 200 with JSON fields active, ai_generated, answer, as_of, confidence, found. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/european-company-registers.

## Where the code is

The Worker that serves this miner is `telegraph-answers-p2`. Its bundled modules are in `../../workers/telegraph-answers-p2/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://telegraph-answers-p2.vercel.app/d/european-company-registers.yaml.
