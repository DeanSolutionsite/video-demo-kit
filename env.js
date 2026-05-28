/**
 * 环境自动检测模块
 * 自动发现 Edge、FFmpeg、Python 的安装路径
 */
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const isWindows = os.platform() === 'win32';
const isMac = os.platform() === 'darwin';
const isLinux = os.platform() === 'linux';

// ===== Edge / Chrome 检测 =====
function findBrowser() {
  const candidates = [];

  if (isWindows) {
    candidates.push(
      path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    );
  } else if (isMac) {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    );
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/chromium-browser',
      '/usr/bin/chromium',
      '/snap/bin/chromium',
      '/usr/bin/microsoft-edge',
    );
  }

  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }

  // 最后尝试 PATH 中的命令
  try {
    if (isWindows) {
      const r = execSync('where msedge 2>nul', { shell: true, encoding: 'utf8', timeout: 5000 }).trim();
      if (r) return r.split('\n')[0].trim();
    } else {
      const r = execSync('which chromium 2>/dev/null || which google-chrome 2>/dev/null || which msedge 2>/dev/null', { shell: true, encoding: 'utf8', timeout: 5000 }).trim();
      if (r) return r;
    }
  } catch (e) { /* ignore */ }

  return null;
}

// ===== FFmpeg 检测 =====
function findFFmpeg() {
  // 先尝试 PATH
  try {
    if (isWindows) {
      const r = execSync('where ffmpeg 2>nul', { shell: true, encoding: 'utf8', timeout: 5000 }).trim();
      if (r) return r.split('\n')[0].trim();
    } else {
      const r = execSync('which ffmpeg 2>/dev/null', { shell: true, encoding: 'utf8', timeout: 5000 }).trim();
      if (r) return r;
    }
  } catch (e) { /* ignore */ }

  // 常见安装路径
  const candidates = [];
  if (isWindows) {
    // Winget
    const wingetBase = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages');
    try {
      if (fs.existsSync(wingetBase)) {
        const dirs = fs.readdirSync(wingetBase).filter(d => d.startsWith('Gyan.FFmpeg'));
        for (const d of dirs) {
          const bin = path.join(wingetBase, d);
          const subs = fs.readdirSync(bin).filter(s => s.startsWith('ffmpeg-'));
          for (const s of subs) {
            candidates.push(path.join(bin, s, 'bin', 'ffmpeg.exe'));
          }
        }
      }
    } catch (e) { /* ignore */ }
    candidates.push(
      'C:\\ffmpeg\\bin\\ffmpeg.exe',
      path.join(process.env.ProgramData || 'C:\\ProgramData', 'chocolatey', 'bin', 'ffmpeg.exe'),
      path.join(process.env.USERPROFILE || '', 'scoop', 'apps', 'ffmpeg', 'current', 'ffmpeg.exe'),
    );
  } else {
    candidates.push(
      '/usr/bin/ffmpeg',
      '/usr/local/bin/ffmpeg',
      '/opt/homebrew/bin/ffmpeg',
    );
  }

  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }

  return null;
}

// ===== Python 检测 =====
function findPython() {
  const candidates = [];
  if (isWindows) {
    const localAppData = process.env.LOCALAPPDATA || '';
    // Python from winget（优先，通常有更多 pip 包如 edge-tts）
    try {
      const parent = path.join(localAppData, 'Python');
      if (fs.existsSync(parent)) {
        const dirs = fs.readdirSync(parent).filter(d => d.startsWith('pythoncore-'));
        dirs.sort().reverse();
        for (const d of dirs) {
          candidates.push(path.join(parent, d, 'python.exe'));
        }
      }
    } catch (e) { /* ignore */ }
    // Python from python.org
    try {
      const base = path.join(localAppData, 'Programs', 'Python');
      if (fs.existsSync(base)) {
        const dirs = fs.readdirSync(base).filter(d => d.startsWith('Python'));
        dirs.sort().reverse();
        for (const d of dirs) {
          candidates.push(path.join(base, d, 'python.exe'));
        }
      }
    } catch (e) { /* ignore */ }
    // Windows Apps
    const winApps = path.join(localAppData, 'Microsoft', 'WindowsApps');
    candidates.push(path.join(winApps, 'python3.exe'));
  }
  candidates.push(isWindows ? 'python' : 'python3', 'python');

  for (const c of candidates) {
    try {
      execSync(`"${c}" --version`, { stdio: 'pipe', timeout: 5000 });
      return c;
    } catch (e) { /* ignore */ }
  }

  return null;
}

// ===== 检测并报告 =====
function detectAll() {
  const browser = findBrowser();
  const ffmpeg = findFFmpeg();
  const python = findPython();

  const ok = [];
  const fail = [];

  if (browser) ok.push('Browser: ' + browser);
  else fail.push('Browser (Edge/Chrome) not found');

  if (ffmpeg) ok.push('FFmpeg: ' + ffmpeg);
  else fail.push('FFmpeg not found. Install: https://ffmpeg.org/download.html');

  if (python) ok.push('Python: ' + python);
  else fail.push('Python not found. Install: https://python.org');

  return { browser, ffmpeg, python, ok, fail };
}

module.exports = { findBrowser, findFFmpeg, findPython, detectAll, isWindows, isMac, isLinux };
