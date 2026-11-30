# FinWire Official Financial Series

Registration `79343`, slug `zk-finseries`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Official BLS monthly CPI and unemployment, New York Fed overnight reference rates, World Bank annual indicators and SEC accounting. Figures identify units, observation periods and sources. Unsupported figures stay unavailable. Crypto market capitalization is currently unavailable. Serves FINANCIAL_DATA. Mission fit: Institutional Markets, Mining and Power, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fin.margyn.workers.dev/financial?asset=What+is+the+unemployment+rate+in+Germany+in+2023%3F" 2. Expect HTTP 200 and JSON with fields answer, as_of, asset, attribution, country_code, data_provider. 3. Through Telegraph the node routes FINANCIAL_DATA questions to this miner (registration 79343, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 79343 (zk-finseries) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FINANCIAL_DATA: rank 11, score 0.1186, epoch 87. The node counts 1 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 1 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, asset, attribution, country_code, data_provider. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-finseries.

## Where the code is

The Worker that serves this miner is `telegraph-fin`. Its bundled modules are in `../../workers/telegraph-fin/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/190f4f1fbb9dca3154ca837e2c337dd259877193/s2/zk-finseries.yaml.
