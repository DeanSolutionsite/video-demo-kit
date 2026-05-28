/**
 * HTML → MP4 渲染管线（无配音版）
 * 用法: node render.js <html文件> [输出文件名] [时长秒数] [帧率]
 * 示例: node render.js video.html output 11 30
 */
const puppeteer = require('puppeteer-core');
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const env = require('./env.js');

async function render(htmlPath, outputName, duration, fps) {
  // 检测环境
  console.log('Checking environment...');
  const cfg = env.detectAll();
  cfg.ok.forEach(o => console.log('  OK  ' + o));
  if (cfg.fail.length) {
    cfg.fail.forEach(f => console.error('  ERR ' + f));
    process.exit(1);
  }
  console.log('');

  outputName = outputName || 'output';
  duration = parseFloat(duration) || 10;
  fps = parseInt(fps) || 30;

  const htmlFile = path.resolve(htmlPath);
  if (!fs.existsSync(htmlFile)) {
    console.error('File not found:', htmlFile);
    process.exit(1);
  }

  const totalFrames = Math.ceil(duration * fps);
  const frameDir = path.join(path.dirname(htmlFile), '.frames');
  const outputPath = path.join(path.dirname(htmlFile), outputName + '.mp4');

  if (fs.existsSync(frameDir)) fs.rmSync(frameDir, { recursive: true });
  fs.mkdirSync(frameDir, { recursive: true });

  console.log('Render pipeline');
  console.log('  source:', htmlFile);
  console.log('  duration:', duration + 's', '| fps:', fps, '| frames:', totalFrames);
  console.log('');

  const browser = await puppeteer.launch({
    executablePath: cfg.browser,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });

  const fileUrl = 'file:///' + htmlFile.replace(/\\/g, '/');
  await page.goto(fileUrl, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => document.readyState === 'complete');
  await new Promise(r => setTimeout(r, 500));

  const frameTime = 1000 / fps;
  console.log('Capturing frames...');
  const t0 = Date.now();

  for (let i = 0; i < totalFrames; i++) {
    const timeMs = i * frameTime;
    await page.evaluate((t) => {
      if (window.__seekTo) window.__seekTo(t / 1000);
    }, timeMs);
    await new Promise(r => setTimeout(r, 16));

    const fname = 'frame_' + String(i).padStart(5, '0') + '.png';
    await page.screenshot({ path: path.join(frameDir, fname), type: 'png' });

    if (i % 30 === 0 || i === totalFrames - 1) {
      const el = (Date.now() - t0) / 1000;
      const eta = i > 0 ? (el / (i + 1)) * (totalFrames - i - 1) : 0;
      process.stdout.write('\r  ' + (i + 1) + '/' + totalFrames +
        ' (' + Math.round((i + 1) / totalFrames * 100) + '%)' +
        ' | ' + el.toFixed(1) + 's | eta ' + eta.toFixed(0) + 's');
    }
  }

  await browser.close();
  const el = ((Date.now() - t0) / 1000).toFixed(1);
  console.log('\n  done in ' + el + 's');

  console.log('\nEncoding MP4...');
  execSync(
    '"' + cfg.ffmpeg + '" -y -framerate ' + fps + ' -i "' + frameDir + '\\frame_%05d.png" -c:v libx264 -pix_fmt yuv420p -preset fast -crf 18 "' + outputPath + '"',
    { stdio: 'inherit' }
  );

  fs.rmSync(frameDir, { recursive: true });

  const mb = (fs.statSync(outputPath).size / 1024 / 1024).toFixed(1);
  console.log('\nDone! ' + outputPath + ' (' + mb + 'MB)');
}

const [,, htmlPath, outputName, duration, fps] = process.argv;
if (!htmlPath) {
  console.log('Usage: node render.js <html> [output] [duration] [fps]');
  process.exit(1);
}

render(htmlPath, outputName, duration, fps).catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});
