/**
 * Zero-dependency GitHub uploader with a friendly Uzbek browser helper UI (http://localhost:3456).
 * Double-clicking `github-yuklash.bat` opens an Uzbek web page with a REAL clickable button
 * that copies the 8-digit code, opens GitHub Device Activation, and live-tracks upload progress.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const OWNER = 'asadbeknosirovmain-jpg';
const REPO = 'logomaker';
const BRANCH = 'main';
const CLIENT_ID = '178c6fc778ccc68e1d6a';
const ROOT = process.cwd();

const IGNORE_DIRS = new Set(['node_modules', '.node', '.next', '.git', '.git-portable', 'storage']);
const IGNORE_FILES = new Set(['.env', '.env.local', 'package-lock.json', 'next-env.d.ts']);

function shouldIgnoreFile(fileName) {
  if (IGNORE_FILES.has(fileName)) return true;
  if (fileName.endsWith('.db') || fileName.endsWith('.db-journal')) return true;
  if (fileName.endsWith('.tsbuildinfo') || fileName.endsWith('.log')) return true;
  if (fileName.endsWith('.bat')) return true;
  return false;
}

function collectFiles(dir, prefix = '') {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      results.push(...collectFiles(path.join(dir, entry.name), `${prefix}${entry.name}/`));
    } else if (entry.isFile()) {
      if (shouldIgnoreFile(entry.name)) continue;
      const content = fs.readFileSync(path.join(dir, entry.name), 'utf8');
      results.push({ posixPath: `${prefix}${entry.name}`, content });
    }
  }
  return results;
}

function openBrowser(url) {
  try {
    const child = spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' });
    child.unref();
  } catch {
    // ignore
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ghApi(token, endpoint, method = 'GET', body = undefined) {
  const res = await fetch(`https://api.github.com${endpoint}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'LogoMaker-Uploader',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { ok: res.ok, status: res.status, data: json };
}

let state = {
  phase: 'starting', // 'waiting_auth' | 'uploading' | 'done' | 'error'
  userCode: '',
  verifyUrl: 'https://github.com/login/device',
  repoUrl: `https://github.com/${OWNER}/${REPO}`,
  fileCount: 0,
  message: 'GitHub bilan bog‘lanilmoqda...',
};

function renderUzbekPage() {
  return `<!DOCTYPE html>
<html lang="uz">
<head>
  <meta charset="UTF-8" />
  <title>LogoMaker — GitHub'ga Yuklash</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; min-height: 100vh; background: #070711; color: #f8fafc; display: flex; align-items: center; justify-content: center; padding: 20px; }
    .card { max-width: 560px; width: 100%; background: #111322; border: 1px solid #2a2f4a; border-radius: 20px; padding: 32px; text-align: center; box-shadow: 0 20px 60px rgba(0,0,0,0.6); }
    h1 { margin: 0 0 8px; font-size: 24px; }
    p { color: #94a3b8; font-size: 15px; line-height: 1.5; margin: 8px 0; }
    .code-box { margin: 22px 0; padding: 18px; background: #090a12; border: 2px dashed #8b5cf6; border-radius: 14px; font-size: 36px; font-weight: 800; letter-spacing: 6px; color: #c4b5fd; user-select: all; }
    .btn { display: inline-block; width: 100%; padding: 16px 22px; border-radius: 14px; border: 0; background: linear-gradient(135deg,#7c3aed,#2563eb); color: #fff; font-size: 17px; font-weight: 700; cursor: pointer; text-decoration: none; margin-top: 8px; }
    .btn:hover { filter: brightness(1.1); }
    .steps { text-align: left; background: #0b0d18; border-radius: 12px; padding: 16px 20px; margin-top: 20px; font-size: 14px; color: #cbd5e1; line-height: 1.7; }
    .status { margin-top: 18px; padding: 12px; border-radius: 10px; font-weight: 600; font-size: 14px; background: #1e1b4b; color: #c7d2fe; }
    .done { background: #064e3b; color: #a7f3d0; font-size: 16px; }
    .err { background: #7f1d1d; color: #fecaca; }
  </style>
</head>
<body>
  <div class="card">
    <h1>🚀 LogoMaker — GitHub'ga Yuklash</h1>
    <p>Barcha <b>${state.fileCount} ta</b> loyiha faylini <b>${OWNER}/${REPO}</b> ichiga avtomatik joylaymiz.</p>

    <div id="authArea">
      <div class="code-box" id="codeText">${state.userCode || '...'}</div>
      <button class="btn" id="openBtn" onclick="copyAndOpen()">
        👉 KODNI NUSXALAB GITHUB'NI OCHISH
      </button>

      <div class="steps">
        <b>GitHub oynasi ochilganda nima qilinadi:</b><br/>
        1️⃣ Birinchi bo‘sh katakcha ustiga sichqonchani bosing va <b>Ctrl + V</b> bosing (yoki yuqoridagi 8 ta harf/raqamni yozing).<br/>
        2️⃣ Yashil <b>Continue</b> (Davom etish) tugmasini bosing.<br/>
        3️⃣ Keyingi sahifa pastidagi yashil <b>Authorize github</b> (Ruxsat berish) tugmasini bosing!
      </div>
    </div>

    <div id="statusBox" class="status">${state.message}</div>
  </div>

  <script>
    let currentCode = "${state.userCode}";
    async function copyAndOpen() {
      try { await navigator.clipboard.writeText(currentCode); } catch (e) {}
      document.getElementById('openBtn').textContent = "✅ Kod nusxalandi! GitHub ochildi...";
      window.open("https://github.com/login/device", "_blank");
    }
    setInterval(async () => {
      try {
        const r = await fetch('/status');
        const s = await r.json();
        if (s.userCode && s.userCode !== currentCode) {
          currentCode = s.userCode;
          document.getElementById('codeText').textContent = s.userCode;
        }
        const box = document.getElementById('statusBox');
        box.textContent = s.message;
        if (s.phase === 'done') {
          box.className = 'status done';
          document.getElementById('authArea').innerHTML =
            '<a class="btn" href="' + s.repoUrl + '" target="_blank">✅ GITHUB SAHIFANI KO\\'RISH</a>';
        } else if (s.phase === 'error') {
          box.className = 'status err';
        }
      } catch (e) {}
    }, 1500);
  </script>
</body>
</html>`;
}

async function main() {
  const files = collectFiles(ROOT);
  state.fileCount = files.length;

  const server = http.createServer((req, res) => {
    if (req.url === '/status') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(state));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderUzbekPage());
  });

  await new Promise((resolve) => server.listen(3456, '127.0.0.1', resolve));

  const res = await fetch('https://github.com/login/device/code', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': 'LogoMaker-Uploader',
    },
    body: JSON.stringify({ client_id: CLIENT_ID, scope: 'repo' }),
  });

  if (!res.ok) {
    state.phase = 'error';
    state.message = `GitHub bilan ulanib bo'lmadi (HTTP ${res.status})`;
    throw new Error(state.message);
  }

  const info = await res.json();
  state.phase = 'waiting_auth';
  state.userCode = info.user_code;
  state.verifyUrl = info.verification_uri;
  state.message = '⏳ Yuqoridagi ko‘k tugmani bosib, GitHub oynasida tasdiqlashingiz kutilmoqda...';

  console.log(`\n🌐 O'zbekcha yordamchi oyna ochildi: http://localhost:3456`);
  console.log(`🔑 GitHub tasdiqlash kodi: ${info.user_code}\n`);
  openBrowser('http://localhost:3456');

  let intervalSec = (info.interval || 5) + 1;
  const deadline = Date.now() + (info.expires_in || 899) * 1000;
  let token = null;

  while (Date.now() < deadline) {
    await sleep(intervalSec * 1000);
    const poll = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': 'LogoMaker-Uploader',
      },
      body: JSON.stringify({
        client_id: CLIENT_ID,
        device_code: info.device_code,
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      }),
    });
    const data = await poll.json();
    if (data.access_token) {
      token = data.access_token;
      break;
    }
    if (data.error === 'slow_down') {
      intervalSec += 5;
    } else if (data.error && data.error !== 'authorization_pending') {
      state.phase = 'error';
      state.message = `Xatolik: ${data.error_description || data.error}`;
      throw new Error(state.message);
    }
  }

  if (!token) {
    state.phase = 'error';
    state.message = 'Tasdiqlash vaqti tugadi. Qaytadan github-yuklash.bat ni ishga tushiring.';
    throw new Error(state.message);
  }

  state.phase = 'uploading';
  state.message = `🚀 Tasdiqlandi! ${files.length} ta fayl GitHub'ga yuklanmoqda (3 soniya)...`;
  console.log(state.message);

  let ref = await ghApi(token, `/repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`);
  if (!ref.ok) {
    const readme = files.find((f) => f.posixPath === 'README.md')?.content || '# LogoMaker\n';
    const initRes = await ghApi(token, `/repos/${OWNER}/${REPO}/contents/README.md`, 'PUT', {
      message: 'Initialize LogoMaker repository',
      content: Buffer.from(readme, 'utf8').toString('base64'),
      branch: BRANCH,
    });
    if (!initRes.ok) {
      throw new Error(`Repozitoriyni boshlab bo'lmadi: ${JSON.stringify(initRes.data)}`);
    }
    ref = await ghApi(token, `/repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`);
  }

  const parentSha = ref.data.object.sha;

  const treeRes = await ghApi(token, `/repos/${OWNER}/${REPO}/git/trees`, 'POST', {
    tree: files.map((f) => ({
      path: f.posixPath,
      mode: '100644',
      type: 'blob',
      content: f.content,
    })),
  });
  if (!treeRes.ok) throw new Error(`Tree xatosi: ${JSON.stringify(treeRes.data)}`);

  const commitRes = await ghApi(token, `/repos/${OWNER}/${REPO}/git/commits`, 'POST', {
    message: 'Deploy LogoMaker Web Studio + Uzbek Telegram Bot',
    tree: treeRes.data.sha,
    parents: [parentSha],
  });
  if (!commitRes.ok) throw new Error(`Commit xatosi: ${JSON.stringify(commitRes.data)}`);

  const updateRef = await ghApi(token, `/repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`, 'PATCH', {
    sha: commitRes.data.sha,
    force: true,
  });
  if (!updateRef.ok) throw new Error(`Branch yangilash xatosi: ${JSON.stringify(updateRef.data)}`);

  state.phase = 'done';
  state.message = '🎉 MUVAFFAQIYATLI YUKLANDI! Endi Antigravity chatiga «yuklandi» deb yozing!';
  console.log('\n🎉 Barcha fayllar GitHub\'ga yuklandi:', state.repoUrl);

  await sleep(15000);
  server.close();
  process.exit(0);
}

main().catch((err) => {
  state.phase = 'error';
  state.message = `Xatolik: ${err.message}`;
  console.error('\n❌ Xatolik:', err.message);
});
