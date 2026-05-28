/**
 * HTML → MP4 渲染管线（配音版）
 * 用法: node render-tts.js <html文件> [输出文件名] [--voice 声线代码]
 * 声线默认: zh-CN-XiaoxiaoNeural（女声·晓晓）
 *
 * HTML 中需包含 <script id="narration" type="application/json">
 * [{"text":"配音文本","start":0,"end":4},...]
 * start/end 单位：秒
 */
const puppeteer = require('puppeteer-core');
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const env = require('./env.js');

// 解析命令行参数
const args = process.argv.slice(2);
let htmlPath, outputName, voice = 'zh-CN-XiaoxiaoNeural';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--voice' && i + 1 < args.length) { voice = args[++i]; }
  else if (!htmlPath) { htmlPath = args[i]; }
  else if (!outputName) { outputName = args[i]; }
}

function run(cmd) {
  console.log('  > ' + cmd.substring(0, 80) + (cmd.length > 80 ? '...' : ''));
  return execSync(cmd, { stdio: 'inherit', timeout: 120000 });
}

async function render() {
  outputName = outputName || 'output';

  // 检测环境
  console.log('Checking environment...');
  const cfg = env.detectAll();
  cfg.ok.forEach(o => console.log('  OK  ' + o));
  if (cfg.fail.length) {
    cfg.fail.forEach(f => console.error('  ERR ' + f));
    process.exit(1);
  }
  console.log('  Voice:', voice);

  const htmlFile = path.resolve(htmlPath);
  const workDir = path.dirname(htmlFile);
  const tmpDir = path.join(workDir, '.render-tmp');
  const outputPath = path.join(workDir, outputName + '.mp4');

  if (fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  // ===== Step 1: 读取配音数据 =====
  console.log('\n[1/4] Reading narration data...');
  const html = fs.readFileSync(htmlFile, 'utf-8');
  const match = html.match(/<script\s+id="narration"\s+type="application\/json">([\s\S]*?)<\/script>/);
  if (!match) {
    console.error('No <script id="narration"> found in HTML. Use render.js instead.');
    process.exit(1);
  }
  const narration = JSON.parse(match[1]);
  const totalDuration = narration[narration.length - 1].end;
  const fps = 30;
  const totalFrames = Math.ceil(totalDuration * fps);
  console.log('  Segments:', narration.length, '| Duration:', totalDuration.toFixed(1) + 's | Frames:', totalFrames);

  // ===== Step 2: TTS =====
  console.log('\n[2/4] Generating TTS audio...');
  const audioFiles = [];
  const ttsScript = path.join(path.dirname(__filename), 'tts.py');

  for (let i = 0; i < narration.length; i++) {
    const seg = narration[i];
    const segDuration = seg.end - seg.start;
    const afile = path.join(tmpDir, 'seg_' + String(i).padStart(2, '0') + '.mp3');
    audioFiles.push(afile);

    const charCount = seg.text.length;
    const naturalDuration = charCount / 4;
    const rateChange = Math.round((naturalDuration / segDuration - 1) * 100);
    const rate = Math.max(-30, Math.min(30, rateChange));
    const rateStr = (rate >= 0 ? '+' : '') + rate + '%';

    console.log('  [' + i + '] ' + seg.start.toFixed(1) + 's-' + seg.end.toFixed(1) + 's ' + charCount + 'chars rate=' + rateStr);
    execSync(
      '"' + cfg.python + '" "' + ttsScript + '" "' + seg.text + '" "' + voice + '" "' + rateStr + '" "' + afile + '"',
      { stdio: 'inherit', timeout: 60000 }
    );
  }

  console.log('  Concatenating audio...');
  const concatFile = path.join(tmpDir, 'concat.txt');
  fs.writeFileSync(concatFile, audioFiles.map(f => "file '" + f.replace(/\\/g, '/') + "'").join('\n'));
  const fullAudio = path.join(tmpDir, 'full-audio.mp3');
  run('"' + cfg.ffmpeg + '" -y -f concat -safe 0 -i "' + concatFile + '" -c copy "' + fullAudio + '"');

  // ===== Step 3: 截图 =====
  console.log('\n[3/4] Rendering frames...');
  const frameDir = path.join(tmpDir, 'frames');
  fs.mkdirSync(frameDir, { recursive: true });

  const browser = await puppeteer.launch({
    executablePath: cfg.browser,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  await page.goto('file:///' + htmlFile.replace(/\\/g, '/'), { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => document.readyState === 'complete');
  await new Promise(r => setTimeout(r, 500));

  const frameTime = 1000 / fps;
  const t0 = Date.now();

  for (let i = 0; i < totalFrames; i++) {
    await page.evaluate((t) => { if (window.__seekTo) window.__seekTo(t / 1000); }, i * frameTime);
    await new Promise(r => setTimeout(r, 16));

    const fname = 'frame_' + String(i).padStart(5, '0') + '.png';
    await page.screenshot({ path: path.join(frameDir, fname), type: 'png' });

    if (i % 30 === 0 || i === totalFrames - 1) {
      const el = (Date.now() - t0) / 1000;
      const eta = i > 0 ? (el / (i + 1)) * (totalFrames - i - 1) : 0;
      process.stdout.write('\r  ' + (i + 1) + '/' + totalFrames + ' (' + Math.round((i + 1) / totalFrames * 100) + '%) | ' + el.toFixed(1) + 's | eta ' + eta.toFixed(0) + 's');
    }
  }
  await browser.close();
  console.log('\n  Done in ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');

  // ===== Step 4: 合成 =====
  console.log('\n[4/4] Encoding MP4 with audio...');
  run('"' + cfg.ffmpeg + '" -y -framerate ' + fps + ' -i "' + frameDir + '\\frame_%05d.png" -i "' + fullAudio + '" -c:v libx264 -pix_fmt yuv420p -preset fast -crf 18 -c:a aac -b:a 128k -shortest "' + outputPath + '"');

  fs.rmSync(tmpDir, { recursive: true });

  const mb = (fs.statSync(outputPath).size / 1024 / 1024).toFixed(1);
  console.log('\nDone! ' + outputPath + ' (' + mb + 'MB)');
}

if (!htmlPath) {
  console.log('Usage: node render-tts.js <html> [output] [--voice voiceCode]');
  console.log('Voices: zh-CN-XiaoxiaoNeural (female, default) | zh-CN-YunxiNeural (male) | zh-CN-YunjianNeural (male narrator)');
  process.exit(1);
}

render().catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});
