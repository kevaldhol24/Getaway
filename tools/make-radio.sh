#!/bin/bash
# Police radio chatter for the game: lines spoken by eSpeak NG with the MBROLA us2/us3 voices, then made to sound
# like a police radio (narrow band, a little grit, static under the voice, a squelch burst before and after).
# Needs: apt-get install espeak-ng mbrola mbrola-us2 mbrola-us3; ffmpeg. Run from the repo root: bash tools/make-radio.sh
# Writes public/audio/radio-<event>-<n>.mp3. The game picks one at random per event (src/audio/radio.ts).
set -e
OUT=public/audio
TMP=$(mktemp -d)

# event|voice|line   (voice: us2 or us3; speed in words per minute)
LINES=$(cat <<'EOF'
wanted|us2|Dispatch, vehicle failing to stop. We are in pursuit.
wanted|us3|All units, suspect vehicle fleeing. Moving to intercept.
backup|us3|Requesting backup.
backup|us2|Need more units on this one.
spikes|us2|Interceptors moving in. Spike strip is down.
spikes|us3|Deploying spikes ahead of the suspect.
roadblock|us3|Setting up a roadblock. Nobody gets through.
roadblock|us2|Block the road. Block the road.
heli|us2|Air unit, you are clear to engage.
heli|us3|Chopper is on the suspect.
takedown|us3|Unit down! Unit down!
takedown|us2|We lost a car!
takedown|us3|Officer needs assistance!
lost|us2|We have lost visual.
lost|us3|Where did it go?
busted|us2|Suspect is in custody.
busted|us3|Got them. Suspect stopped.
drowned|us2|Suspect went into the water.
EOF
)

declare -A COUNT
while IFS='|' read -r event voice line; do
  [ -z "$event" ] && continue
  n=$(( ${COUNT[$event]:-0} + 1 )); COUNT[$event]=$n
  espeak-ng -v mb-$voice -s 172 -p 45 -w "$TMP/v.wav" "$line" < /dev/null
  dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$TMP/v.wav")
  # Voice: band-limited and driven a little; static underneath; a squelch burst at each end.
  ffmpeg -nostdin -y -loglevel error \
    -i "$TMP/v.wav" \
    -f lavfi -t 0.14 -i "anoisesrc=color=white:amplitude=0.5:sample_rate=22050" \
    -f lavfi -t "$dur" -i "anoisesrc=color=pink:amplitude=0.04:sample_rate=22050" \
    -f lavfi -t 0.22 -i "anoisesrc=color=white:amplitude=0.45:sample_rate=22050" \
    -filter_complex "\
[0:a]aresample=22050,highpass=f=350,lowpass=f=3000,acompressor=threshold=0.05:ratio=6:makeup=4,volume=1.6,alimiter=limit=0.7,adelay=150|150[v];\
[1:a]highpass=f=900,lowpass=f=4000,afade=t=out:st=0.06:d=0.08[s1];\
[2:a]highpass=f=500,lowpass=f=3500,adelay=150|150[bg];\
[3:a]highpass=f=900,lowpass=f=4000,afade=t=in:d=0.02,afade=t=out:st=0.08:d=0.14[s2];\
[s1][v][bg]amix=inputs=3:normalize=0:duration=longest[mid];\
[mid][s2]concat=n=2:v=0:a=1,volume=0.9[out]" \
    -map "[out]" -ac 1 -ar 22050 -codec:a libmp3lame -b:a 48k "$OUT/radio-$event-$n.mp3"
  echo "radio-$event-$n: $line"
done <<< "$LINES"
rm -rf "$TMP"
