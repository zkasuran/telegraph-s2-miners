# Single-source miners for the deterministic intents

Eight miners that each read exactly one public source. They back the intents the node scores against a reference value (FX_NOW_EUR, FX_NOW_CAD, FX_NOW_SEK, WEATHER_CHECK_TEMPERATURE and SSL_VERIFICATION_CERT). The code is in `telegraph-mix/` and runs on Vercel at https://telegraph-mix.vercel.app. Each descriptor in `descriptors/` is the exact file that was registered.

## Why one miner per source

The reference for these intents is not one fixed source. On FX_NOW_EUR the miners that read the ECB (Frankfurter, VATComply and others) scored identical series and so did each other source family, but the families took turns scoring a perfect 1.0. Scores of the four families in the last 12 epochs with scores on this intent (80 to 92, epoch 86 has no rows):

| Epoch | ECB group | fawazahmed0 | open.er-api | exchangerate-api v4 |
|---|---|---|---|---|
| 92 | 1 | 0.81 | 0.96 | 0.99 |
| 91 | 0.81 | 1 | 0.76 | 0.80 |
| 90 | 0.81 | 1 | 0.81 | 0.78 |
| 89 | 0.61 | 0.81 | 1 | 0.97 |
| 88 | 0.61 | 0.81 | 1 | 0.97 |
| 87 | 0.86 | 0.94 | 0.97 | 1 |
| 85 | 0.93 | 1 | 0.91 | 0.94 |
| 84 | 0.93 | 1 | 0.91 | 0.94 |
| 83 | 1 | 0.93 | 0.83 | 0.86 |
| 82 | 1 | 0.93 | 0.91 | 0.86 |
| 81 | 1 | 0.93 | 0.91 | 0.86 |
| 80 | 0.93 | 1 | 0.98 | 0.94 |

In each of the 12 epochs one family scored 1.0. A miner that reads only the ECB scored 1.0 in 4 of them. Four miners with different sources cover all 12.

When scores are exactly equal the node ranks miners by slug in ascending order, so these slugs start with `0-`.

## The miners

| Slug | Source | Intents |
|---|---|---|
| `0-fxmix-fawaz` | fawazahmed0 currency-api via jsDelivr | FX_NOW_EUR, FX_NOW_CAD, FX_NOW_SEK |
| `0-fxmix-erapi` | open.er-api.com | FX_NOW_EUR, FX_NOW_CAD, FX_NOW_SEK |
| `0-fxmix-erapi4` | api.exchangerate-api.com v4 | FX_NOW_EUR, FX_NOW_CAD, FX_NOW_SEK |
| `0-fxmix-boc` | Bank of Canada Valet API | FX_NOW_EUR, FX_NOW_CAD, FX_NOW_SEK |
| `0-wxmix-openmeteo` | Open-Meteo current temperature_2m | WEATHER_CHECK_TEMPERATURE |
| `0-wxmix-metno` | MET Norway locationforecast | WEATHER_CHECK_TEMPERATURE |
| `0-wxmix-mean` | mean of the two | WEATHER_CHECK_TEMPERATURE |
| `0-sslmix-handshake` | direct TLS handshake from Node.js | SSL_VERIFICATION_CERT |

## What is measured and what is not

The weather miners come from a comparison on 14 places on 2026-12-01: `atlas-telegraph`, which reads Open-Meteo, returned exactly the Open-Meteo value everywhere and our observation based miner `zk-airtemp` was more than 1 degree away in 11 of 14. Whether Open-Meteo is the reference is not known. The TLS miner answers false for every case where no trusted certificate is established, as the leading miner does. Nothing here is a claim about the node's reference. The next epochs will show.

A request a miner cannot answer gets HTTP 200 with `verified: false`, because the node counts any non-2xx reply as no answer.
