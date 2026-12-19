#!/bin/sh
# Generates the in-app Arabic voice clips for prayer tasks (public/sounds/), played by
# src/pages/KidDashboard.jsx through src/prayers.js:
#   pray_first_<kid>_<prayer>.mp3 — a kid asks for screen time / PlayStation before praying
#   prayed_on_time_<kid>.mp3      — the celebration when a prayer is done within its time
# plus generic versions without a name (pray_first_<prayer>.mp3, prayed_on_time.mp3) for any other kid.
# Same voice and tool as scripts/gen-kid-prayer-clips.sh (edge-tts, `pip install edge-tts`; set
# EDGE_TTS if it isn't on PATH). The phrases, kids' names included, are sent to Microsoft's speech service.
# <kid> is users.name lowercased, letters and digits only. Add a kid below (with m or f for the
# Arabic grammar), run this, then deploy.sh.
set -e
EDGE_TTS=${EDGE_TTS:-edge-tts}
VOICE=${VOICE:-ar-SA-HamedNeural}
mkdir -p "$(dirname "$0")/../public/sounds"
cd "$(dirname "$0")/../public/sounds"
# speak <file> <text> — the service occasionally returns no audio, so try a few times.
speak() {
  for attempt in 1 2 3 4 5; do
    if "$EDGE_TTS" --voice "$VOICE" --text "$2" --write-media "$1" 2>/dev/null && [ -s "$1" ]; then return 0; fi
    sleep 3
  done
  echo "Could not generate $1" >&2; return 1
}
PRAYERS="fajr:الفجر dhuhr:الظهر asr:العصر maghrib:المغرب isha:العشاء"

for prayer in $PRAYERS; do
  key=${prayer%%:*}; label=${prayer#*:}
  speak "pray_first_${key}.mp3" "انتظر قليلاً! لم تُصلِّ ${label} بعد. الصلاة أولاً، ثم وقت الشاشة. صلِّ ${label} الآن، واضغط تم، ثم اطلب مرة أخرى."
done
speak "prayed_on_time.mp3" "ما شاء الله! صليت في وقتها. لك نقاط مضاعفة. بارك الله فيك!"

for kid in "yahia:يحيى:m" "farida:فريدة:f"; do
  slug=$(echo "$kid" | cut -d: -f1); name=$(echo "$kid" | cut -d: -f2); g=$(echo "$kid" | cut -d: -f3)
  for prayer in $PRAYERS; do
    key=${prayer%%:*}; label=${prayer#*:}
    if [ "$g" = f ]; then
      text="يا ${name}، انتظري قليلاً! لم تُصلّي ${label} بعد. الصلاة أولاً، ثم وقت الشاشة. صلّي ${label} الآن، واضغطي تم، ثم اطلبي مرة أخرى."
    else
      text="يا ${name}، انتظر قليلاً! لم تُصلِّ ${label} بعد. الصلاة أولاً، ثم وقت الشاشة. صلِّ ${label} الآن، واضغط تم، ثم اطلب مرة أخرى."
    fi
    speak "pray_first_${slug}_${key}.mp3" "$text"
  done
  if [ "$g" = f ]; then
    speak "prayed_on_time_${slug}.mp3" "ما شاء الله يا ${name}! صليتِ في وقتها. لكِ نقاط مضاعفة. بارك الله فيكِ!"
  else
    speak "prayed_on_time_${slug}.mp3" "ما شاء الله يا ${name}! صليت في وقتها. لك نقاط مضاعفة. بارك الله فيك!"
  fi
done
