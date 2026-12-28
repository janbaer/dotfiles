# Bench history

Every model that took part, best first. Numbers compare only within one run: prompts and criteria change.

## 2026-12-17, 39 prompts x 3 runs

| result | model | ok | missed | false | exact | p95 | cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| #1 | typesafe/jev-1.16 | 117 | 0/48 | 0/69 | 100% | 320ms | $0.0017 |
| #2 | microsoft/microsoft-decision-1 | 117 | 0/48 | 0/69 | 100% | 460ms | $0.0017 |
| #3 | perplexity/pplx-decider-v1.2 | 117 | 0/48 | 0/69 | 97% | 339ms | $0.001 |
| dropped | nace-ai/drex-max | 117 | 0/48 | 0/69 | 97% | 728ms | $0.003 |
| dropped | perplexity/guardian-1-decider | 117 | 0/48 | 0/69 | 95% | 346ms | $0.001 |
| dropped | google/gemini-decision-2 | 117 | 0/48 | 0/69 | 92% | 332ms | $0.0048 |
| dropped | nvidia/nemotron-3.5-decision-8b | 117 | 0/48 | 1/69 | 99% | 637ms | $0.0028 |
| dropped | baseten/mammoth-1 | 117 | 0/48 | 3/69 | 97% | 736ms | $0.0052 |
| dropped | perplexity/pplx-decider-flash-v1.2 | 115 | 4/48 | 3/69 | 87% | 1962ms | $0.0005 |
| dropped | morph/reflex | 117 | 6/48 | 3/69 | 87% | 356ms | $0.0021 |
| dropped | typesafe/jev-1.14 | 117 | 12/48 | 0/69 | 91% | 406ms | $0.0034 |
| dropped | liquid/d1-ultra | 117 | 3/48 | 12/69 | 90% | 548ms | $0.0017 |
| dropped | baseten/joey-1 | 117 | 15/48 | 15/69 | 69% | 520ms | $0.0005 |

## 2026-12-28, 43 prompts x 2 runs

| result | model | ok | missed | false | exact | p95 | cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| #1 | typesafe/jev-1.16 | 86 | 0/36 | 0/50 | 99% | 372ms | $0.0013 |
| #2 | microsoft/microsoft-decision-1 | 86 | 1/36 | 0/50 | 100% | 444ms | $0.0013 |
| #3 | perplexity/pplx-decider-v1.2 | 86 | 0/36 | 2/50 | 93% | 406ms | $0.0008 |
