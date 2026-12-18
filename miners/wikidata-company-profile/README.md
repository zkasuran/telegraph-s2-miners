# Company identity from SEC EDGAR, GLEIF and Wikidata

Registration `6371`, slug `wikidata-company-profile`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Fills out a partial business record (a web domain, brand, ticker or company name) with its registered identity: legal entity name, federal EIN, state of incorporation, SIC industry and business address from the SEC EDGAR company record and for companies that do not file with the SEC the legal name, jurisdiction, registration number, status and registered address from the GLEIF Global LEI Index, found by name inside the country Serves B2B_IDENTITY_ENRICHMENT. Mission fit: Institutional Markets, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers-p2.vercel.app/company?company=Apple+Inc&prompt=Write+one+short+sentence+about+rain.&query=climate+change" 2. Expect HTTP 200 and JSON with fields ai_generated, answer, as_of, cik, company, confidence. 3. Through Telegraph the node routes B2B_IDENTITY_ENRICHMENT questions to this miner (registration 6371, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6371 (wikidata-company-profile) is active on the Telegraph devnode since 2026-12-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields ai_generated, answer, as_of, cik, company, confidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/wikidata-company-profile.

## Where the code is

The Worker that serves this miner is `telegraph-answers-p2`. Its bundled modules are in `../../workers/telegraph-answers-p2/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://telegraph-answers-p2.vercel.app/d/wikidata-company-profile.yaml.
