# Bench history

Every model that took part, best first. Numbers compare only within one run: prompts and criteria change.

## 2026-12-17, 84 prompts x 3 runs

| result | model | ok | acc | under | over | eff | e-under | e-over | stable | p50 | p95 | cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| #1 | perplexity/pplx-decider-flash-v1.2 | 252 | 77% | 21% | 1% | 48% | 48% | 5% | 100% | 237ms | 975ms | $0.0012 |
| #2 | perplexity/pplx-decider-v1.2 | 252 | 76% | 19% | 5% | 56% | 31% | 13% | 100% | 306ms | 368ms | $0.0025 |
| #3 | morph/reflex | 252 | 74% | 26% | 0% | 43% | 46% | 11% | 100% | 348ms | 411ms | $0.0054 |
| dropped | baseten/mammoth-1 | 252 | 70% | 26% | 4% | 38% | 49% | 13% | 100% | 304ms | 627ms | $0.0129 |
| dropped | perplexity/guardian-1-decider | 252 | 69% | 19% | 12% | 43% | 45% | 12% | 100% | 303ms | 403ms | $0.0024 |
| dropped | nace-ai/drex-max | 252 | 69% | 17% | 14% | 52% | 35% | 13% | 100% | 405ms | 686ms | $0.0083 |
| dropped | liquid/d1-ultra | 252 | 60% | 26% | 14% | 37% | 54% | 10% | 100% | 301ms | 931ms | $0.0045 |
| dropped | typesafe/jev-1.14 | 252 | 59% | 38% | 3% | 41% | 45% | 14% | 95% | 248ms | 410ms | $0.0081 |
| dropped | google/gemini-decision-2 | 252 | 55% | 24% | 21% | 35% | 51% | 14% | 100% | 305ms | 824ms | $0.0124 |
| dropped | baseten/joey-1 | 252 | 51% | 42% | 7% | 40% | 52% | 7% | 100% | 281ms | 548ms | $0.0013 |
| dropped | typesafe/jev-1.16 | 252 | 50% | 16% | 34% | 37% | 48% | 15% | 92% | 277ms | 468ms | $0.004 |
| dropped | nvidia/nemotron-3.5-decision-8b | 252 | 49% | 49% | 2% | 39% | 55% | 6% | 94% | 350ms | 823ms | $0.0073 |
| dropped | microsoft/microsoft-decision-1 | 252 | 47% | 43% | 10% | 30% | 52% | 18% | 94% | 408ms | 513ms | $0.0044 |
| rejected | parallel/decisions-fast | 252 | 46% | 8% | 46% | 39% | 45% | 15% | 96% | 772ms | 1020ms | $0.252 |
| failed | liquid/d1.1 | 0 | - | - | - | - | - | - | - | - | - | $0 |

## 2026-12-17, change by hand

`perplexity/pplx-decider-flash-v1.2` left the top 3 because OpenRouter retires it on 2026-12-28. `baseten/mammoth-1`, fourth in the last run, took its place.
