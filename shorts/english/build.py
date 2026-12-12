#!/usr/bin/env python3
"""일상 영어 쇼츠 빌더: episodes/<id>.json -> out/<id>.mp4

1) 대사별 TTS 생성(캐시) + 캐릭터별 피치 보정
2) 비트(장면) 타임라인 계산 + 오디오 믹스
3) render.js(Playwright)로 프레임 렌더 후 ffmpeg로 합성
"""
import hashlib, json, os, subprocess, sys, urllib.parse, urllib.request, wave
import numpy as np

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ROOT, ".cache")
OUT = os.path.join(ROOT, "out")
SR = 44100
FPS = 30
PITCH = {"cat": 1.18, "penguin": 0.9, "owl": 1.0, "narrator": 1.0}
GAP_CHUNK = 0.35  # 천천히 읽기에서 덩어리 사이 간격


def sh(*args):
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def tts_mp3(text, lang, slow):
    os.makedirs(CACHE, exist_ok=True)
    key = hashlib.sha1(f"{lang}|{slow}|{text}".encode()).hexdigest()[:16]
    path = os.path.join(CACHE, key + ".mp3")
    if not os.path.exists(path):
        q = urllib.parse.urlencode({"ie": "UTF-8", "client": "gtx", "tl": lang, "q": text,
                                    "ttsspeed": "0.3" if slow else "1"})
        req = urllib.request.Request("https://translate.googleapis.com/translate_tts?" + q,
                                     headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=30) as r, open(path, "wb") as f:
            f.write(r.read())
    return path


def load_clip(text, lang, who, slow=False):
    """TTS -> 앞뒤 무음 제거 + 피치 보정된 float32 배열"""
    mp3 = tts_mp3(text, lang, slow)
    wav = mp3[:-4] + f"_{who}.wav"
    if not os.path.exists(wav):
        p = PITCH.get(who, 1.0)
        af = ("silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
              "silenceremove=start_periods=1:start_threshold=-45dB,areverse")
        if abs(p - 1.0) > 1e-3:
            af += f",rubberband=pitch={p}"
        sh("ffmpeg", "-y", "-i", mp3, "-af", af, "-ac", "1", "-ar", str(SR), wav)
    with wave.open(wav) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    return a


def say_audio(say):
    who, lang = say["who"], say["lang"]
    if "chunks" in say:
        parts = []
        for i, c in enumerate(say["chunks"]):
            if i:
                parts.append(np.zeros(int(GAP_CHUNK * SR), np.float32))
            parts.append(load_clip(c, lang, who, say.get("slow", False)))
        return np.concatenate(parts)
    return load_clip(say["text"], lang, who, say.get("slow", False))


def tick(freq=1150, dur=0.09):
    t = np.arange(int(dur * SR)) / SR
    return (0.35 * np.sin(2 * np.pi * freq * t) * np.exp(-t * 35)).astype(np.float32)


def build(ep_id):
    ep = json.load(open(os.path.join(ROOT, "episodes", ep_id + ".json"), encoding="utf-8"))
    t = 0.0
    voice_events = []  # (start, samples, who)
    sfx_events = []
    beats = []
    for b in ep["beats"]:
        start = t
        info = dict(b)
        if b.get("countdown"):
            n = b["countdown"]
            info["cdStart"] = start + 0.25
            for i in range(n):
                sfx_events.append((start + 0.25 + i, tick()))
            t = start + 0.25 + n + 0.1
        elif b.get("say"):
            a = say_audio(b["say"])
            s0 = start + b.get("pre", 0.2)
            voice_events.append((s0, a, b["say"]["who"]))
            info["talk"] = {"who": b["say"]["who"], "start": s0, "end": s0 + len(a) / SR}
            t = s0 + len(a) / SR + b.get("hold", 0.5)
        else:
            t = start + b.get("dur", 1.0)
        info["start"], info["end"] = start, t
        beats.append(info)

    total = t
    n = int(total * SR) + SR
    mix = np.zeros(n, np.float32)
    for s0, a, _ in voice_events:
        i = int(s0 * SR)
        mix[i:i + len(a)] += a * 0.95
    for s0, a in sfx_events:
        i = int(s0 * SR)
        mix[i:i + len(a)] += a
    peak = np.abs(mix).max()
    if peak > 0.98:
        mix *= 0.98 / peak

    # 입 모양용 프레임별 음량(대사 중일 때만)
    nf = int(np.ceil(total * FPS))
    env = []
    hop = SR // FPS
    for f in range(nf):
        seg = mix[f * hop:(f + 1) * hop]
        env.append(round(float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0, 4))

    os.makedirs(OUT, exist_ok=True)
    wav_path = os.path.join(OUT, ep_id + ".wav")
    with wave.open(wav_path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix[:int(total * SR)] * 32767).astype(np.int16).tobytes())

    tl = {"fps": FPS, "duration": total, "frames": nf, "env": env, "beats": beats,
          "header": ep["header"], "quiz": ep["quiz"], "answerCard": ep["answerCard"],
          "theme": ep.get("theme", "diner"), "menu": ep.get("menu")}
    tl_path = os.path.join(OUT, ep_id + ".timeline.json")
    json.dump(tl, open(tl_path, "w", encoding="utf-8"), ensure_ascii=False)
    print(f"{ep_id}: {total:.2f}s, {nf} frames")
    if "--no-video" in sys.argv:
        return
    mp4 = os.path.join(OUT, ep_id + ".mp4")
    subprocess.run(["node", os.path.join(ROOT, "render.js"), tl_path, wav_path, mp4], check=True)
    print("->", mp4)


if __name__ == "__main__":
    for e in [a for a in sys.argv[1:] if not a.startswith("--")] or ["ep01"]:
        build(e)
