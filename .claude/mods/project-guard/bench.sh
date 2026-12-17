#!/usr/bin/env bash
# Usage: bench.sh [-n runs] [new-model ...]
# Runs dataset.jsonl with the request the hook sends, against the top 3 from candidates.txt,
# the active model and the given models. The best three stay in candidates.txt, bench-history.md records
# every participant.
set -euo pipefail

dir=$(dirname "$(readlink -f "$0")")
runs=3
if [[ ${1:-} == -n ]]; then
  runs=$2
  shift 2
fi
active=$(gojq -r .model "$dir/question.json")
while IFS= read -r model; do models+=("$model"); done < <(cat "$dir/candidates.txt" <(printf '%s\n' "$active" "$@") | awk 'NF && !seen[$0]++')
min_confidence=$(gojq .minConfidence "$dir/question.json")
timeout=$(gojq '.timeoutMs / 1000' "$dir/question.json")
: "${OPENROUTER_API_KEY:?OPENROUTER_API_KEY is not set}"

out=${XDG_STATE_HOME:-$HOME/.local/state}/claude-project-guard/bench-$(date +%Y%m%dT%H%M%S).jsonl
mkdir -p "$(dirname "$out")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

run_case() {
  local model=$1 line=$2 id=$3 request=$4 response latency
  for ((run = 1; run <= runs; run++)); do
    response=$(curl -sS -m "$timeout" -w '\n%{time_total}' https://openrouter.ai/api/alpha/decisions \
      -H "Authorization: Bearer $OPENROUTER_API_KEY" \
      -H "Content-Type: application/json" -d "$request" 2>&1) || true
    latency=${response##*$'\n'}
    gojq -nc --arg model "$model" --argjson id "$id" --argjson case "$line" --argjson min "$min_confidence" \
      --arg body "${response%$'\n'*}" --arg latency "$latency" '
      ($body | try fromjson catch null) as $r
      | ($r.answers.topic.choice // null) as $choice
      | def foreign($c): $c != null and $c != "message" and $c != "general" and $c != $case.session;
        {model: $model, id: $id, session: $case.session, prompt: $case.prompt, expected: $case.expected,
         choice: $choice, confidence: $r.answers.topic.confidence,
         should_alarm: foreign($case.expected),
         alarms: (foreign($choice) and $r.answers.topic.confidence >= $min),
         latency: ($latency | tonumber? // null), cost: ($r.usage.cost // 0),
         error: (if $choice then null else $body[0:200] end)}'
  done
}

bench_model() {
  local model=$1 id=0 line request requests
  requests=$(bun "$dir/bench-requests.ts" "$model")
  while IFS= read -r line <&3 && IFS= read -r request <&4; do
    ((++id))
    run_case "$model" "$line" "$id" "$request"
  done 3<"$dir/dataset.jsonl" 4<<<"$requests" >"$tmp/${model//\//_}.jsonl"
}

prompts=$(grep -c . "$dir/dataset.jsonl")
echo "${#models[@]} models x $prompts prompts x $runs runs" >&2
for model in "${models[@]}"; do
  bench_model "$model" &
  workers+=($!)
done
for worker in "${workers[@]}"; do
  wait "$worker" || { echo "a worker failed, candidates.txt and history unchanged" >&2; exit 1; }
done
cat "$tmp"/*.jsonl >"$out"

gojq -rs '
  def pct(a; b): if b == 0 then "-" else (100 * a / b | round | tostring) + "%" end;
  def missed: map(select(.should_alarm and (.alarms | not))) | length;
  def false_alarms: map(select((.should_alarm | not) and .alarms)) | length;
  def ok: map(select(.error == null));
  def exact: map(select(.choice == .expected)) | length;
  def p95: map(.latency) | sort | .[((length - 1) * 0.95 | floor)] * 1000 | round;
  ["model", "ok", "missed", "false", "exact", "p95", "cost"],
  (group_by(.model) | sort_by((ok | length == 0), missed + false_alarms, -(ok | exact), (map(.cost) | add))[]
    | [.[0].model, (ok | length),
       "\(missed)/\(map(select(.should_alarm)) | length)",
       "\(false_alarms)/\(map(select(.should_alarm | not)) | length)",
       pct(ok | exact; ok | length),
       "\(p95)ms",
       "$\(map(.cost) | add * 10000 | round / 10000)"])
  | @tsv' "$out" >"$tmp/ranking.tsv"

gojq -rs '
  map(select(.error == null and .should_alarm != .alarms)) | group_by([.model, .id])[]
  | "\(.[0].model): [\(.[0].session)] \(.[0].prompt)  expected \(.[0].expected), got \(map(.choice) | join(", "))"' "$out"
echo "raw results: $out" >&2
"$dir/../bench-top3.sh" "$dir" "$active" "$prompts prompts x $runs runs" "$tmp/ranking.tsv"
