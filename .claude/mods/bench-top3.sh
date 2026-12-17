#!/usr/bin/env bash
# Usage: bench-top3.sh <mod-dir> <active-model> <runs-label> <ranking.tsv>
# ranking.tsv: header line, then one line per model, best first. Column 1 is the model,
# column 2 the number of successful responses.
# Keeps the best three in <mod-dir>/candidates.txt and records every participant in
# <mod-dir>/bench-history.md.
set -euo pipefail

dir=$1 active=$2 label=$3 ranking=$4
candidates=$dir/candidates.txt
history=$dir/bench-history.md

column -t -s$'\t' "$ranking"

while IFS=$'\t' read -r model ok _; do
  if [[ $ok == 0 ]] && grep -qxF "$model" "$candidates"; then
    echo "$model from the top 3 gave no answer, candidates.txt and history unchanged" >&2
    exit 1
  fi
done < <(tail -n +2 "$ranking")

{
  printf '\n## %s, %s\n\n' "$(date +%F)" "$label"
  head -1 "$ranking" | awk -F'\t' -v OFS=' | ' '{$1=$1; print "| result | " $0 " |"; printf "|"; for (i = 0; i <= NF; i++) printf " --- |"; print ""}'
} >>"$history"

rank=0 top=()
while IFS= read -r line; do
  IFS=$'\t' read -r model ok _ <<<"$line"
  if [[ $ok == 0 ]]; then
    result=failed
  elif ((++rank <= 3)); then
    result="#$rank"
    top+=("$model")
  elif grep -qxF "$model" "$candidates"; then
    result=dropped
  else
    result=rejected
  fi
  echo "| $result | ${line//$'\t'/ | } |" >>"$history"
done < <(tail -n +2 "$ranking")

printf '%s\n' "${top[@]}" >"$candidates"
echo
echo "top 3: ${top[*]}"
if [[ ${top[0]} != "$active" ]]; then
  echo "active model is $active, the winner is ${top[0]}"
fi
