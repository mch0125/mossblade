# 일상 영어 쇼츠

일상 일본어 쇼츠와 같은 포맷(1080x1920, 약 58초)으로 만드는 영어 회화 쇼츠입니다.

구성: 상황 제시 → A/B 퀴즈(4초 카운트다운) → 오답 시도 → 부엉이 선생님 정답과 단어 풀이 → ✗/✓ 팁 → 발음 팁 → 따라 하기 3회 → 실전 대화 → "댓글에 '완료'!"

## 만들기

```
python3 build.py ep01          # episodes/ep01.json -> out/ep01.mp4
python3 build.py ep01 --no-video   # 오디오와 타임라인만 (길이 확인용)
```

- 새 에피소드: `episodes/ep01.json`을 복사해 대사, 자막, 퀴즈만 바꾸면 됩니다.
- 음성: Google 번역 TTS (영어/한국어), 고양이는 피치를 높이고 펭귄은 낮춤.
- 필요한 것: Python 3 + numpy, Node + Playwright(Chromium), ffmpeg(rubberband 포함), Noto Sans CJK KR 글꼴.
