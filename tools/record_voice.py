"""Records the match timer's announcer lines (assets/audio/) with Kokoro, a free voice model (Apache 2.0).
Run it after changing a line in assets/js/match-voice.js, or after adding a season there and to RECORDED.

  1. pip install kokoro-onnx soundfile
  2. From https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 download
     kokoro-v1.0.onnx and voices-v1.0.bin (about 350 MB) into a folder OUTSIDE this repository.
  3. python tools/record_voice.py <that folder>          (add --all to record every line again)
  4. python tools/build_pages.py
"""
import json, os, re, subprocess, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# folder: (Kokoro voices to blend, speed, semitones to raise it). "ftc" is the blend closest in pitch, pace and tone to
# the voice at FTC events (it is not a copy of it). The neutral ones are the calmest clear blends: their pitch moves the least.
VOICES = {"ftc": ("af_heart+af_sarah", 1.0, 3), "neutral": ("af_river+af_alloy", 1.0, 0), "deep": ("am_michael+am_onyx+am_adam", 1.0, 0)}
JS = """const V=require('./assets/js/match-voice.js'),M=require('./assets/js/match-model.js'),S=require('./assets/js/sheet-model.js');
const plans=(y)=>Object.keys(M.MODES).map((m)=>M.plan(m,{endgame:S.extras(y).endgame,year:y})),room={};
for(const y of V.RECORDED)for(const p of plans(y)){const l=V.lines(p,y);l.forEach((x,i)=>{const g=l[i+1]?l[i+1].at-x.at:3;room[x.text]=Math.min(room[x.text]??9,g)})}
console.log(JSON.stringify(V.script(plans).map((t)=>({t,f:V.clip(t),room:room[t]}))))"""

def tidy(a, sr):
    """Cuts silence off both ends and makes every line equally loud."""
    loud = np.flatnonzero(np.abs(a) > 0.012); a = a[max(0, loud[0] - int(sr * .02)):loud[-1] + int(sr * .06)].astype(np.float64)
    a *= 0.16 / np.sqrt(np.mean(a[np.abs(a) > 0.02] ** 2)); a = np.where(np.abs(a) > .8, np.sign(a) * (.8 + .18 * np.tanh((np.abs(a) - .8) / .18)), a)
    n = int(sr * .03); a[-n:] *= np.linspace(1, 0, n); return a.astype(np.float32)

def higher(a, up):
    """Raises the pitch by playing the line faster; it was recorded slower to make up for it."""
    if up == 1: return a
    n = int(len(a) / up); return np.fft.irfft(np.fft.rfft(a)[:n // 2 + 1], n) * n / len(a)

def main():
    folder, every = sys.argv[1], "--all" in sys.argv
    find = lambda s: os.path.join(folder, next(f for f in os.listdir(folder) if f.endswith(s)))
    lines = json.loads(subprocess.run(["node", "-e", JS], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", check=True).stdout)
    k, bad = Kokoro(find(".onnx"), find(".bin")), 0
    for name, (blend, speed, notes) in VOICES.items():
        parts = blend.split("+"); voice = sum(k.get_voice_style(p) for p in parts) / len(parts); up = 2 ** (notes / 12)
        out = os.path.join(ROOT, "assets", "audio", name); os.makedirs(out, exist_ok=True); want = {l["f"] + ".mp3" for l in lines}
        for old in set(f for f in os.listdir(out) if f.endswith(".mp3")) - want: os.remove(os.path.join(out, old)); print("no longer used:", old)
        for l in lines:
            path = os.path.join(out, l["f"] + ".mp3")
            if os.path.exists(path) and not every: continue
            rate = speed
            while True:  # a little faster if it would run into the next line. Exclamation marks make it sound excited, so they're left out
                a, sr = k.create(l["t"].replace("!", "."), voice=voice, speed=rate / up, lang="en-us"); a = tidy(higher(a, up), sr)
                if len(a) / sr <= l["room"] - .05 or rate > 1.4: break
                rate += .08
            if len(a) / sr > l["room"]: bad += 1; print(f"TOO LONG ({len(a)/sr:.2f} s, has {l['room']:.2f}):", l["t"])
            sf.write(path, a, sr, format="MP3", bitrate_mode="VARIABLE", compression_level=.6)
        files = [os.path.join(out, f) for f in os.listdir(out)]; print(f"{name}: {len(files)} lines, {sum(map(os.path.getsize, files)) // 1024} KB")
    sys.exit(1 if bad else 0)

if __name__ == "__main__": main()
