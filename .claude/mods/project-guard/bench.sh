#!/usr/bin/env bash
# Usage: bench.sh [-n runs] [model]
# Runs dataset.jsonl against the decision model with the request the hook sends.
set -euo pipefail

dir=$(dirname "$(readlink -f "$0")")
runs=3
if [[ ${1:-} == -n ]]; then
  runs=$2
  shift 2
fi
model=${1:-$(gojq -r .model "$dir/question.json")}
min_confidence=$(gojq .minConfidence "$dir/question.json")
timeout=$(gojq '.timeoutMs / 1000' "$dir/question.json")
: "${OPENROUTER_API_KEY:?OPENROUTER_API_KEY is not set}"

out=${XDG_STATE_HOME:-$HOME/.local/state}/claude-project-guard/bench-$(date +%Y%m%dT%H%M%S).jsonl
mkdir -p "$(dirname "$out")"

run_case() {
  local line=$1 id=$2 request response latency
  request=$(gojq -nc --arg model "$model" --argjson case "$line" \
    --slurpfile projects "$dir/projects.json" --slurpfile question "$dir/question.json" '
    {model: $model,
     state: "Session project: \($case.session)\nPrompt: \($case.prompt)",
     questions: {topic: {type: "choice", instructions: $question[0].instructions,
       criteria: (($projects[0] | map({(.folder): .description}) | add) + $question[0].criteria)}}}')
  for ((run = 1; run <= runs; run++)); do
    response=$(curl -sS -m "$timeout" -w '\n%{time_total}' https://openrouter.ai/api/alpha/decisions \
      -H "Authorization: Bearer $OPENROUTER_API_KEY" \
      -H "Content-Type: application/json" -d "$request" 2>&1) || true
    latency=${response##*$'\n'}
    gojq -nc --argjson id "$id" --argjson case "$line" --argjson min "$min_confidence" \
      --arg body "${response%$'\n'*}" --arg latency "$latency" '
      ($body | try fromjson catch null) as $r
      | ($r.answers.topic.choice // null) as $choice
      | def foreign($c): $c != null and $c != "message" and $c != "general" and $c != $case.session;
        {id: $id, session: $case.session, prompt: $case.prompt, expected: $case.expected,
         choice: $choice, confidence: $r.answers.topic.confidence,
         should_alarm: foreign($case.expected),
         alarms: (foreign($choice) and $r.answers.topic.confidence >= $min),
         latency: ($latency | tonumber? // null),
         error: (if $choice then null else $body[0:200] end)}'
  done
}

echo "$model: $(grep -c . "$dir/dataset.jsonl") prompts x $runs runs" >&2
id=0
while IFS= read -r line; do
  ((++id))
  run_case "$line" "$id" &
  ((id % 8 == 0)) && wait
done <"$dir/dataset.jsonl" >"$out"
wait

gojq -rs '
  map(select(.error == null)) as $ok
  | def pct(a; b): if b == 0 then "-" else (100 * a / b | round | tostring) + "%" end;
  "cases ok:        \($ok | length) of \(length) (errors: \(length - ($ok | length)))",
  "exact choice:    \(pct($ok | map(select(.choice == .expected)) | length; $ok | length))",
  "missed alarms:   \(map(select(.should_alarm and (.alarms | not))) | length) of \(map(select(.should_alarm)) | length)",
  "false alarms:    \(map(select((.should_alarm | not) and .alarms)) | length) of \(map(select(.should_alarm | not)) | length)",
  "",
  "wrong verdict:",
  (map(select(.should_alarm != .alarms)) | group_by(.id)[] | "  [\(.[0].session)] \(.[0].prompt)  expected \(.[0].expected), got \(map(.choice // "error") | join(", "))")' "$out"
echo "raw results: $out" >&2
