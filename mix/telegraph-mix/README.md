# telegraph-mix

Single-source public data readers that back a few Telegraph miners of the wallet 0x8b22...5287. One route per source, so each registered miner reads exactly one upstream.

| Route | Source | Intent |
|---|---|---|
| `/api/fx/fawaz?currency=EUR` | fawazahmed0 currency-api via jsDelivr | FX_NOW_EUR, FX_NOW_CAD, FX_NOW_SEK |
| `/api/fx/erapi?currency=EUR` | open.er-api.com | FX_NOW_* |
| `/api/fx/erapi4?currency=EUR` | api.exchangerate-api.com v4 | FX_NOW_* |
| `/api/fx/boc?currency=EUR` | Bank of Canada Valet API | FX_NOW_* |
| `/api/weather/openmeteo?location=London` | Open-Meteo current temperature_2m | WEATHER_CHECK_TEMPERATURE |
| `/api/weather/metno?location=London` | MET Norway locationforecast | WEATHER_CHECK_TEMPERATURE |
| `/api/weather/mean?location=London` | mean of the two | WEATHER_CHECK_TEMPERATURE |
| `/api/ssl?host=example.com` | direct TLS handshake from Node.js | SSL_VERIFICATION_CERT |

A request that cannot be answered gets HTTP 200 with `status`, `verified:false` and `confidence:0` and the reason. The node counts any non-2xx reply as no answer.
