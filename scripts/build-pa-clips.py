#!/usr/bin/env python3
"""GKH-225: render the Goalkeeper Wars PA announcer clip library.

One fixed neural voice (Microsoft Edge neural TTS, en-US-EmmaNeural -- "Cheerful",
rate +10%, natural pitch). v2 (Billy t747u) switched from en-US-AvaNeural for a more
exuberant, wider-ranging delivery at the same pacing. -> mono 24 kHz 32 kbps MP3, silence-trimmed, in public/audio/pa/.
Usage: /tmp/pa-tts-venv/bin/python scripts/build-pa-clips.py [--out DIR]
"""
import asyncio, json, os, subprocess, sys, tempfile
import edge_tts

VOICE = "en-US-EmmaNeural"
RATE = "+10%"
PITCH = "+0Hz"
# Emma is naturally warmer/darker than Ava; a gentle presence lift restores the bright
# "smile" in the upper mids so the stadium PA chain (which rolls off above ~3.4 kHz)
# still carries an excited, lively voice. Pitch is untouched.
PRESENCE_EQ = "equalizer=f=2400:t=q:w=0.9:g=5,treble=g=4:f=3800:width_type=q:w=0.7"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else os.path.join(ROOT, "public", "audio", "pa")

NUM = ["zero", "one", "two", "three", "four", "five", "six", "seven"]
MAXS = 7

CLIPS = {
    "taking-pitch": "Here come the teams, taking the pitch in one on one on one formation!",
    "kickoff": "Here we go! Kickoff! First to five points, one on one on one, Goalkeeper Wars!",
    "prep-dribble-shot": "She dribbles the pass forward at her feet and sets up her shot.",
    "prep-lines-up": "She lines up her shot from the ground.",
    "prep-puts-down": "She puts the ball down at her feet and dribbles forward.",
    "prep-throw": "She holds the ball, plants her feet and winds up to throw!",
    "prep-kick": "She holds the ball, plants her feet and sets up her kick.",
    "save-collapse": "What a save! She collapses onto one leg and scoops the shot cleanly into her chest!",
    "save-knee-drop": "What a save! She shuffles across, drops a knee and scoops the shot cleanly!",
    "save-legs-out": "What a save! She kicks her legs out and smothers the low drive!",
    "kick-save-clean": "Kick save! She blocks the low strike with her boot!",
    "save-basket": "What a save! She steps behind it and takes a clean basket catch!",
    "save-high-catch": "What a save! She hops up and plucks the high shot out of the air!",
    "save-stretch-dive": "What a save! She flies across at full stretch to deny the shot!",
    "kick-save-rebound": "Kick save! She sticks out a boot and deflects the drive away!",
    "parry-legs-out": "Parry! She kicks her legs out, snaps her hands down low and rebounds the shot!",
    "tip-high": "Tip! She springs up and parries the high strike away!",
    "parry-stretch": "Parry! She stretches out and palms the shot away!",
    "rebound-block": "Rebound! She blocks the shot back out!",
    "goal": "Goal! Yes!",
    "goal-scores": "Goal! She scores! Yes!",
    "wins": "What a finish!",
    "subs": "Substitutions on both sides.",
    "final-score": "And that's the final score!",
    "rebound-out-1": "Rebound out! She parries it out of bounds and must chase it. One opposing attack out, two versus three.",
    "rebound-out-2": "Rebound out! She parries it out of bounds and must chase it. Two opposing attacks out, two versus three.",
    "rebound-out-3": "Rebound out! She parries it out of bounds and must chase it. Three opposing attacks out, two versus three.",
}
for pre, word in (("wide", "Wide!"), ("wayoff", "Way off!")):
    for how, phrase in (("wide", "flies wide of the post"), ("over", "sails over the crossbar")):
        for sev in (1, 2, 3):
            att = "one opposing attack" if sev == 1 else f"{NUM[sev]} opposing attacks"
            CLIPS[f"{pre}-{how}-{sev}"] = (
                f"{word} The shot {phrase} and rolls out of play. She has to go around the sideline to retrieve it. "
                f"{att.capitalize()} out, two versus three!"
            )
for a in range(MAXS + 1):
    for b in range(MAXS + 1):
        CLIPS[f"score-{a}-{b}"] = f"{NUM[a].capitalize()} to {NUM[b]}."

async def render(cid, text, tmp, sem):
    raw = os.path.join(tmp, cid + ".src.mp3")
    async with sem:
        for attempt in range(4):
            try:
                await edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH).save(raw)
                break
            except Exception as e:
                if attempt == 3:
                    raise
                await asyncio.sleep(2 + attempt * 2)
    dst = os.path.join(OUT, cid + ".mp3")
    trim = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.02"
    subprocess.run([
        "ffmpeg", "-y", "-loglevel", "error", "-i", raw,
        "-af", f"{trim},areverse,{trim},areverse,adelay=30,apad=pad_dur=0.06,{PRESENCE_EQ}",
        "-ac", "1", "-ar", "24000", "-b:a", "32k", "-map_metadata", "-1", dst,
    ], check=True)

async def main():
    os.makedirs(OUT, exist_ok=True)
    sem = asyncio.Semaphore(6)
    with tempfile.TemporaryDirectory() as tmp:
        await asyncio.gather(*(render(c, t, tmp, sem) for c, t in CLIPS.items()))
    manifest = {"voice": VOICE, "rate": RATE, "pitch": PITCH, "clips": CLIPS}
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "pa-clips-manifest.json"), "w") as f:
        json.dump(manifest, f, indent=1, ensure_ascii=False)
    print(f"{len(CLIPS)} clips -> {OUT}")

asyncio.run(main())
