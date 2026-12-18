#!/usr/bin/env bash
set -uo pipefail

script="$(cd "$(dirname "$0")/.." && pwd)/hooks/speak.sh"
work="$(mktemp -d)"
trap 'pkill -P $$ 2>/dev/null; rm -rf "$work"' EXIT
failed=0

check() {
  if eval "$2"; then echo "ok   $1"; else echo "FAIL $1"; failed=1; fi
}

real_mpv="$(command -v mpv)"
mkdir -p "$work/bin"
cat >"$work/bin/curl" <<'FAKE'
#!/usr/bin/env bash
while (($#)); do case "$1" in -o) out="$2"; shift 2;; -d) body="$2"; shift 2;; *) shift;; esac; done
[[ -n "${FAKE_LOG:-}" ]] && printf '%s' "$body" | gojq -c . >>"$FAKE_LOG"
[[ "$body" == *zwei* ]] && sleep "${FAKE_DELAY:-0}"
head -c "${FAKE_PCM_BYTES:-3}" /dev/zero >"$out"
FAKE
cat >"$work/bin/mpv" <<'FAKE'
#!/usr/bin/env bash
[[ -n "${FAKE_STOP:-}" ]] && trap 'trap "" TERM; sleep "$FAKE_STOP"; exit' TERM
cat >/dev/null
sleep "${FAKE_PLAY:-0}"
FAKE
chmod +x "$work/bin/curl" "$work/bin/mpv"

export PATH="$work/bin:$PATH" OPENROUTER_TTS_API_KEY=test TMPDIR="$work/tmp"
mkdir -p "$TMPDIR"
unset XDG_RUNTIME_DIR
rundir="$TMPDIR/claude-speak-$(id -u)"
victim="$work/victim"

speak() { printf 'female\x1fKore\x1f\x1feins\n' | bash "$script" 2>"$work/err"; }

echo precious >"$victim"
mkdir -m 775 "$rundir"
chmod 775 "$rundir"
ln -s "$victim" "$rundir/claude-speak.pid"
speak
check "permissive directory with a planted pidfile symlink is refused" '[[ $? -eq 2 ]]'
check "the symlink target stays unchanged" '[[ "$(cat "$victim")" == precious ]]'

chmod 700 "$rundir"
speak
check "a private directory with a planted symlink is replaced, not followed" '[[ $? -eq 0 && "$(cat "$victim")" == precious ]]'

rm -rf "$rundir"
ln -s "$work" "$rundir"
speak
check "a symlinked runtime directory is refused" '[[ $? -eq 2 ]]'
rm -f "$rundir"

FAKE_PLAY=30 FAKE_STOP=0.5 bash -c 'printf "female\x1fKore\x1f\x1feins\n" | bash "$0"' "$script" &
for _ in $(seq 50); do [[ -s "$rundir/claude-speak.pid" ]] && break; sleep 0.1; done
sleep 0.3
old="$(cat "$rundir/claude-speak.pid")"
FAKE_PLAY=30 bash -c 'printf "male\x1fPuck\x1f\x1feins\n" | bash "$0"' "$script" &
new=""
for _ in $(seq 300); do
  new="$(cat "$rundir/claude-speak.pid" 2>/dev/null)"
  [[ -n "$new" && "$new" != "$old" ]] && break
  sleep 0.01
done
check "a second start takes over only after the first one is gone" '[[ -n "$new" && "$new" != "$old" ]] && ! kill -0 -- "-$old" 2>/dev/null'
sleep 0.7
check "pid and voice of the second run survive the takeover" '[[ "$(cat "$rundir/claude-speak.pid")" == "$new" && "$(cat "$rundir/claude-speak.voice")" == "male Puck" ]] && kill -0 "$new"'
kill -TERM -- "-$new"
for _ in $(seq 50); do kill -0 -- "-$new" 2>/dev/null || break; sleep 0.1; done

start() { FAKE_PLAY=30 FAKE_STOP="$1" bash -c 'printf "%s\x1f\x1feins\n" "$1" | bash "$0"' "$script" "$2" 2>>"$work/takeover" & }
start 0.8 $'female\x1fKore'
for _ in $(seq 50); do pgrep -f "$work/bin/mpv" >/dev/null && break; sleep 0.1; done
sleep 0.2
start 0 $'female\x1fLeda'
second=$!
sleep 0.3
start 0 $'male\x1fPuck'
for _ in $(seq 30); do kill -0 "$second" 2>/dev/null || break; sleep 0.1; done
for _ in $(seq 30); do pgrep -f "$work/bin/mpv" >/dev/null && break; sleep 0.1; done
players="$(pgrep -f "$work/bin/mpv")"
check "a third start during a takeover leaves only the latest speech playing" '[[ "$(wc -w <<<"$players")" == 1 && "$(ps -o pgid= -p "$players" | tr -d " ")" == "$(cat "$rundir/claude-speak.pid")" && "$(cat "$rundir/claude-speak.voice")" == "male Puck" ]] && ! grep -q "cannot overwrite" "$work/takeover"'
for player in $players; do kill -TERM -- "-$(ps -o pgid= -p "$player" | tr -d ' ')" 2>/dev/null; done
for _ in $(seq 50); do pgrep -f "$work/bin/mpv" >/dev/null || break; sleep 0.1; done

rm -rf "$rundir"
FAKE_LOG="$work/bodies" bash "$script" de-DE 2>"$work/err" < <(printf 'male\x1fCharon\x1fSprich ruhig.\x1fzwei\nmale\x1fPuck\x1f\x1fdrei\n')
check "each chunk is sent with its own voice" 'gojq -e "select(.input == \"zwei\") | .voice == \"Charon\"" "$work/bodies" >/dev/null && gojq -e "select(.input == \"drei\") | .voice == \"Puck\"" "$work/bodies" >/dev/null'
check "empty instructions survive and are not sent" '[[ "$(grep -c "\"input\":\"drei\"" "$work/bodies")" == 1 ]] && ! grep "\"input\":\"drei\"" "$work/bodies" | grep -q instructions'
check "instructions and language go with their chunk" 'grep "\"input\":\"zwei\"" "$work/bodies" | grep -q "\"instructions\":\"Sprich ruhig.\"" && grep -q "\"languageCode\":\"de-DE\"" "$work/bodies"'

rm -rf "$rundir"
FAKE_PLAY=30 bash -c 'printf "female\x1fKore\x1f\x1feins\nmale\x1fPuck\x1f\x1fzwei\n" | bash "$0"' "$script" &
third=$!
for _ in $(seq 50); do [[ -s "$rundir/claude-speak.voice" ]] && break; sleep 0.1; done
check "the voice file carries gender and voice of the first chunk" '[[ "$(cat "$rundir/claude-speak.voice")" == "female Kore" ]]'
pid="$(cat "$rundir/claude-speak.pid")"
kill -TERM -- "-$pid" 2>/dev/null
wait "$third" 2>/dev/null
check "the voice file is removed together with the pidfile" '[[ ! -e "$rundir/claude-speak.voice" && ! -e "$rundir/claude-speak.pid" ]]'

cat >"$work/bin/mpv" <<FAKE
#!/usr/bin/env bash
XDG_RUNTIME_DIR="$work" exec "$real_mpv" --ao=null "\$@"
FAKE
rm -rf "$rundir"
start=$(date +%s%3N)
printf 'female\x1fKore\x1f\x1feins\nmale\x1fPuck\x1f\x1fzwei\n' | FAKE_PCM_BYTES=96000 bash "$script" &
run=$!
changed=""
while kill -0 "$run" 2>/dev/null; do
  [[ -z "$changed" && "$(cat "$rundir/claude-speak.voice" 2>/dev/null)" == "male Puck" ]] && changed=$(date +%s%3N)
  sleep 0.02
done
end=$(date +%s%3N)
offset=$((end - 2000 - ${changed:-0}))
echo "     switch to the second voice $((changed - start)) ms after the start, offset to the boundary ${offset} ms"
check "the voice changes at the heard boundary, not when the audio is written" '[[ -n "$changed" ]] && ((offset < 400 && offset > -400))'

rm -rf "$rundir"
printf 'female\x1fKore\x1f\x1feins\nmale\x1fPuck\x1f\x1fzwei\n' | FAKE_PCM_BYTES=48000 FAKE_DELAY=3 bash "$script" &
run=$!
gap=0 wrong=0 switched=0
while kill -0 "$run" 2>/dev/null; do
  voice="$(cat "$rundir/claude-speak.voice" 2>/dev/null)"
  heard="$(echo '{"command":["get_property","audio-pts"]}' | nc -U -N -w1 "$TMPDIR"/tmp.*/mpv.sock 2>/dev/null |
    gojq -r '.data // empty | if . > 1.4 then "well into second" elif . > 1 then "second" elif . >= 0.95 then "end of first" else "first" end' 2>/dev/null)"
  case "$voice: $heard" in
    "male Puck: "*second) switched=1 ;;
    "male Puck: "*first) wrong=1 ;;
    "female Kore: end of first") gap=$((gap + 1)) ;;
    "female Kore: well into second") wrong=1 ;;
  esac
  sleep 0.02
done
echo "     $gap samples at the end of the first section with the first voice"
check "a late section switches the voice only once mpv plays it" '((gap > 10 && switched && !wrong))'

mkdir "$work/nonc"
printf '#!/usr/bin/env bash\necho "nc [-options] hostname port[s], -n Numeric, -u UDP, ranges: lo-hi [inclusive]" >&2\n' >"$work/nonc/nc"
chmod +x "$work/nonc/nc"
printf 'female\x1fKore\x1f\x1feins\nmale\x1fPuck\x1f\x1fzwei\n' | PATH="$work/nonc:$PATH" FAKE_PCM_BYTES=9600 bash "$script" 2>"$work/err"
check "an nc without -U and -N is reported and the speech still plays" '[[ $? -eq 0 ]] && grep -q "^Hinweis: nc" "$work/err"'
check "no socket or voice file is left behind" '[[ ! -e "$rundir/claude-speak.voice" ]] && ! compgen -G "${TMPDIR}/tmp.*/mpv.sock" >/dev/null'

exit "$failed"
