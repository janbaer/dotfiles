#!/usr/bin/env bash
# Usage: bench.sh [-n runs] [new-model ...]
# Runs the top 3 from candidates.txt, the active model and the given models. The best three stay in
# candidates.txt, bench-history.md records every participant.
set -euo pipefail

dir=$(dirname "$(readlink -f "$0")")
runs=3
if [[ ${1:-} == -n ]]; then
  runs=$2
  shift 2
fi
active=$(gojq -r .model "$dir/config.json")
while IFS= read -r model; do models+=("$model"); done < <(cat "$dir/candidates.txt" <(printf '%s\n' "$active" "$@") | awk 'NF && !seen[$0]++')
timeout=$(gojq '.timeoutMs / 1000' "$dir/config.json")
: "${OPENROUTER_API_KEY:?OPENROUTER_API_KEY is not set}"

out=${XDG_STATE_HOME:-$HOME/.local/state}/claude-model-router/bench-$(date +%Y%m%dT%H%M%S).jsonl
mkdir -p "$(dirname "$out")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

bench_model() {
  local model=$1 id=0 line request requests response latency
  requests=$(bun "$dir/bench-requests.ts" "$model")
  while IFS= read -r line <&3 && IFS= read -r request <&4; do
    ((++id))
    for ((run = 1; run <= runs; run++)); do
      response=$(curl -sS -m "$timeout" -w '\n%{time_total}' https://openrouter.ai/api/alpha/decisions \
        -H "Authorization: Bearer $OPENROUTER_API_KEY" \
        -H "Content-Type: application/json" -d "$request" 2>&1) || true
      latency=${response##*$'\n'}
      gojq -nc --arg model "$model" --argjson id "$id" --argjson case "$line" \
        --arg body "${response%$'\n'*}" --arg latency "$latency" '
        ($body | try fromjson catch null) as $r | {
          model: $model, id: $id, expected: $case.expected, expected_effort: $case.expected_effort,
          choice: $r.answers.model.choice, confidence: $r.answers.model.confidence,
          effort: $r.answers.effort.choice,
          latency: ($latency | tonumber? // null), cost: ($r.usage.cost // 0),
          error: (if $r.answers.model.choice then null else $body[0:200] end)
        }'
    done
  done 3<"$dir/dataset.jsonl" 4<<<"$requests" >"$tmp/${model//\//_}.jsonl"
}

echo "${#models[@]} models x $(grep -c . "$dir/dataset.jsonl") prompts x $runs runs" >&2
for model in "${models[@]}"; do
  bench_model "$model" &
  workers+=($!)
done
for worker in "${workers[@]}"; do
  wait "$worker" || { echo "a worker failed, candidates.txt and history unchanged" >&2; exit 1; }
done
cat "$tmp"/*.jsonl >"$out"

gojq -rs '
  {haiku: 0, sonnet: 1, opus: 2, fable: 3} as $tier
  | {low: 0, medium: 1, high: 2, xhigh: 3} as $etier
  | def pct(a; b): if b == 0 then "-" else (100 * a / b | round | tostring) + "%" end;
    def q(p): sort | if length == 0 then null else .[((length - 1) * p | floor)] end;
    def ok: map(select(.error == null));
    def accuracy: (map(select(.choice == .expected)) | length) / length;
  ["model", "ok", "acc", "under", "over", "eff", "e-under", "e-over", "stable", "p50", "p95", "cost"],
  (group_by(.model) | sort_by(-accuracy, (map(.cost) | add))[]
    | ok as $ok
    | ($ok | map(.latency)) as $lat
    | [ .[0].model, ($ok | length),
        pct(accuracy; 1),
        pct($ok | map(select($tier[.choice] < $tier[.expected])) | length; $ok | length),
        pct($ok | map(select($tier[.choice] > $tier[.expected])) | length; $ok | length),
        pct($ok | map(select(.effort == .expected_effort)) | length; $ok | length),
        pct($ok | map(select(.effort != null and $etier[.effort] < $etier[.expected_effort])) | length; $ok | length),
        pct($ok | map(select(.effort != null and $etier[.effort] > $etier[.expected_effort])) | length; $ok | length),
        pct($ok | group_by(.id) | map(select(map(.choice) | unique | length == 1)) | length;
            $ok | map(.id) | unique | length),
        ($lat | q(0.5) | if . then "\(. * 1000 | round)ms" else "-" end),
        ($lat | q(0.95) | if . then "\(. * 1000 | round)ms" else "-" end),
        "$\(map(.cost) | add * 10000 | round / 10000)" ])
  | @tsv' "$out" >"$tmp/ranking.tsv"
echo "raw results: $out" >&2
"$dir/../bench-top3.sh" "$dir" "$active" "$(grep -c . "$dir/dataset.jsonl") prompts x $runs runs" "$tmp/ranking.tsv"
