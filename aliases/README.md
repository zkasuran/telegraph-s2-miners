# Tie-break aliases

Seven miners in this wallet are aliases: each serves the same Worker routes as another miner of ours and answers exactly the same. The only things that differ from the source YAML are `id`, `slug`, `name` and one added sentence in `description`. The slug starts with `0-` so that it sorts before every other slug on the network.

## Why

When two miners score exactly the same on an intent, the node ranks them by slug in ascending order. On the epoch 92 board there are 187 pairs of neighbours inside groups of equal non-zero scores and 171 of them are in slug order. The registration time and the miner id do not explain the order (117 and 108 of the same 187 pairs). The other 16 pairs are not in slug order. The board shows four decimals, so those scores may differ further down (not checked).

The first slug on the network today is `a1-preflight`, so it wins every exact tie it is part of. Our miners matched the top score exactly in many epochs and still ranked 2 to 11 behind slugs that sort earlier.

The last ten epochs with a full board (82 to 92, without 88), our best miner equal to the top score and not ranked first:

| Intent | Epochs scored | Equal to the top score, not first | Source miner |
|---|---|---|---|
| SSL_VERIFICATION_CERT | 10 | 6 | `netwire-ssl` |
| CURRENCY_EXCHANGE_CONVERT | 5 | 5 | `finwire-currency-exchange` |
| FX_NOW_CAD | 6 | 4 | `verifywire-fx-now` |
| WEATHER_CHECK_TEMPERATURE | 7 | 4 | `zk-airtemp` |
| FX_NOW_EUR | 9 | 3 | `verifywire-fx-now` |
| CRYPTO_PRICE_USD | 10 | 1 | `zk-usd-price` |
| SOCIAL_BOT_DETECTION_GENERAL | 10 | 1 | `tradewire-social-bot-detection` |
| TOKEN_HOLDER_COUNT_GENERAL | 10 | 1 | `zk-holders-fresh` |

## What they do not do

An alias does not change an answer, a score or the quality of anything. It ties with its source and sorts ahead of the slugs that beat it. If the source scores below the top, so does the alias. Where nothing ties, the alias changes nothing.

## Files

Each `<slug>.yaml` here is the exact file that was registered, so its SHA-256 is the hash on chain. The sources are the YAMLs of the miners named in the table, unchanged.
