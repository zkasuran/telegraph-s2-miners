# NetWire IP Geolocation

Registration `5385`, slug `netwire-ip-geolocation`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Geolocation of an IPv4 or IPv6 address, read live at request time from two keyless public providers, ipwho.is and ip-api.com, raced so the first to answer wins and one being slow never blocks the other. Answers the IP_GEOLOCATION intent with the country, region, city, latitude and longitude, timezone, network operator and ASN. Serves IP_GEOLOCATION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-net.margyn.workers.dev/ip-geolocate?ip=8.8.8.8" 2. Expect HTTP 200 and JSON with fields answer, anycast, anycast_source_url, as_of, asn, attribution. 3. Through Telegraph the node routes IP_GEOLOCATION questions to this miner (registration 5385, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: ip is an IPv4 or IPv6 address such as 8.8.8.8 or 2001:4860:4860::8888. A whole question is accepted too, the address is read from it.

## Evidence

Registration 5385 (netwire-ip-geolocation) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: IP_GEOLOCATION: rank 15, score 0.0633, epoch 214. The node counts 25 requests served by this miner. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields answer, anycast, anycast_source_url, as_of, asn, attribution. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/netwire-ip-geolocation.

## Where the code is

The Worker that serves this miner is `telegraph-net`. Its bundled modules are in `../../workers/telegraph-net/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmYg2XYHmBZ54RTKhdNVAwynZRhhVonQ79Ai1iQve7VwvV.
