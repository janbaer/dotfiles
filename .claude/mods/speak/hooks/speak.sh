#!/usr/bin/env bash
set -uo pipefail

[[ "$(ps -o pgid= -p $$ | tr -d ' ')" == "$$" ]] || exec setsid bash "$0" "$@"

language="${1:-}"
model="google/gemini-3.8-flash-lite-tts"
rate=24000
max_parallel=3

[[ -n "${OPENROUTER_TTS_API_KEY:-}" ]] || {
  echo "OPENROUTER_TTS_API_KEY is not set" >&2
  exit 2
}

rundir="${XDG_RUNTIME_DIR:-}"
if [[ -z "$rundir" ]]; then
  rundir="${TMPDIR:-/tmp}/claude-speak-$(id -u)"
  mkdir -m 700 "$rundir" 2>/dev/null
  [[ -d "$rundir" && ! -L "$rundir" && -O "$rundir" && "$(ls -ld "$rundir")" == drwx------* ]] || {
    echo "$rundir is not a private directory of this user" >&2
    exit 2
  }
fi
pidfile="$rundir/claude-speak.pid"
voicefile="$rundir/claude-speak.voice"

mapfile -t chunks
n=${#chunks[@]}

voice_of() {
  local gender voice
  IFS=$'\x1f' read -r gender voice _ <<<"${chunks[$1]}"
  echo "$gender $voice"
}

publish() {
  local tmp="$voicefile.$$"
  rm -f "$tmp"
  (set -C && voice_of "$1" >"$tmp") && mv -f "$tmp" "$voicefile"
}

exec 9>"$rundir/claude-speak.lock"
flock 9
old=""
[[ -L "$pidfile" ]] || old="$(cat "$pidfile" 2>/dev/null)"
if [[ -n "$old" ]] && grep -aq speak.sh "/proc/$old/cmdline" 2>/dev/null && kill -TERM -- "-$old" 2>/dev/null; then
  for ((i = 0; i < 40; i++)); do
    kill -0 -- "-$old" 2>/dev/null || break
    sleep 0.05
  done
  kill -KILL -- "-$old" 2>/dev/null
fi
rm -f "$pidfile"
publish 0
(set -C && echo $$ >"$pidfile") || exit 2

dir="$(mktemp -d)"
cleanup() {
  trap '' TERM
  trap - EXIT INT
  kill -TERM -- "-$$" 2>/dev/null
  wait
  [[ "$(cat "$pidfile" 2>/dev/null)" == "$$" ]] && rm -f "$pidfile" "$voicefile"
  rm -rf "$dir" "$voicefile.$$"
}
trap cleanup EXIT
trap 'exit 143' TERM INT
exec 9>&-

fetch() {
  local i="$1" voice instructions text body
  IFS=$'\x1f' read -r _ voice instructions text <<<"${chunks[i]}"
  body="$(gojq -n --arg m "$model" --arg i "$text" --arg v "$voice" --arg s "$instructions" --arg l "$language" \
    '{model: $m, input: $i, voice: $v, response_format: "pcm"} + (if $s == "" then {} else {instructions: $s} end) + (if $l == "" then {} else {languageCode: $l} end)')"
  if printf 'Authorization: Bearer %s\n' "$OPENROUTER_TTS_API_KEY" |
    curl -sS --fail-with-body --max-time 120 -o "$dir/$i.tmp" https://openrouter.ai/api/v1/audio/speech \
      -H @- -H 'Content-Type: application/json' -d "$body" 2>"$dir/$i.log"; then
    mv "$dir/$i.tmp" "$dir/$i.pcm"
  else
    head -c 300 "$dir/$i.tmp" >>"$dir/$i.log" 2>/dev/null
    : >"$dir/$i.err"
  fi
}

await_chunk() {
  until [[ -e "$dir/$1.pcm" || -e "$dir/$1.err" ]]; do sleep 0.05; done
  [[ -e "$dir/$1.pcm" ]]
}

follow() {
  local i bytes=0 pause
  for ((i = 0; i < n - 1; i++)); do
    await_chunk "$i" || return
    bytes=$((bytes + $(stat -c %s "$dir/$i.pcm")))
    [[ "$(voice_of "$i")" == "$(voice_of $((i + 1)))" ]] && continue
    [[ "$(nc -h 2>&1)" =~ \[-[a-zA-Z0-9]*N[a-zA-Z0-9]*U ]] || {
      echo "Hinweis: nc mit -U und -N fehlt, claude-speak.voice bleibt bei der ersten Stimme" >&2
      return
    }
    await_chunk "$((i + 1))" || return
    while :; do
      pause="$(echo '{"command":["get_property","audio-pts"]}' | nc -U -N -w1 "$dir/mpv.sock" 2>/dev/null |
        gojq -r --argjson t "$bytes" --argjson bps "$((rate * 2))" \
          'if .data == null then 0.1 else ($t / $bps - .data) | if . < 0 then 0 else ([. - 0.15, 0.05] | max | [., 0.5] | min) end end' 2>/dev/null)"
      [[ "$pause" == 0 ]] && break
      sleep "${pause:-0.1}"
    done
    publish "$((i + 1))"
  done
}

play() {
  local i
  if ((n > 1)); then follow </dev/null >/dev/null & fi
  for ((i = 0; i < n; i++)); do
    if ! await_chunk "$i"; then
      cat "$dir/$i.log" >&2
      return 1
    fi
    cat "$dir/$i.pcm"
  done
}

play | mpv --really-quiet --no-terminal --demuxer=rawaudio --demuxer-rawaudio-rate=$rate \
  --demuxer-rawaudio-channels=1 --demuxer-rawaudio-format=s16le --input-ipc-server="$dir/mpv.sock" - &
player=$!

for ((i = 0; i < n; i++)); do
  compgen -G "$dir/*.err" >/dev/null && break
  while (($(jobs -rp | wc -l) > max_parallel)); do wait -n; done
  fetch "$i" &
done

wait "$player"
