// 사용법: node render.js <timeline.json> <audio.wav> <out.mp4>
//        node render.js <timeline.json> --stills <dir> <frame...>   (확인용 정지 화면)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

(async () => {
  const [tlPath, a2, a3, ...rest] = process.argv.slice(2);
  const tl = JSON.parse(fs.readFileSync(tlPath, 'utf8'));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(__dirname, 'scene.html'));
  await page.evaluate(t => window.setTimeline(t), tl);
  await page.evaluate(() => document.fonts.ready);

  if (a2 === '--stills') {
    fs.mkdirSync(a3, { recursive: true });
    for (const f of rest.map(Number)) {
      await page.evaluate(f => window.renderAt(f), f);
      await page.screenshot({ path: path.join(a3, `f${String(f).padStart(4, '0')}.png`) });
    }
    await browser.close();
    return;
  }

  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', String(tl.fps), '-c:v', 'mjpeg', '-i', '-',
    '-i', a2,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-shortest', '-movflags', '+faststart', a3],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  const write = buf => new Promise(res => ff.stdin.write(buf) ? res() : ff.stdin.once('drain', res));
  for (let f = 0; f < tl.frames; f++) {
    await page.evaluate(f => window.renderAt(f), f);
    await write(await page.screenshot({ type: 'jpeg', quality: 92 }));
    if (f % 300 === 0) process.stdout.write(`  frame ${f}/${tl.frames}\n`);
  }
  ff.stdin.end();
  await new Promise((res, rej) => ff.on('close', c => (c === 0 ? res() : rej(new Error('ffmpeg ' + c)))));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
