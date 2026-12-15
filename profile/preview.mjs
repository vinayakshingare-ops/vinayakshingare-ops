import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const cardsDir = path.join(__dirname, 'cards');
const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));

const PORT = Number(process.env.PORT || 4321);

function renderColumn(mode) {
  const bg = mode === 'dark' ? '#0d1117' : '#ffffff';
  const fg = mode === 'dark' ? '#e6edf3' : '#1f2328';
  const border = mode === 'dark' ? '#30363d' : '#d0d7de';
  const img = (name, w) => `<img src="/cards/${name}-${mode}.svg" width="${w}" style="display:inline-block;vertical-align:top;" alt="${name}" />`;

  return `
    <section style="background:${bg};color:${fg};border:1px solid ${border};border-radius:12px;padding:24px;max-width:896px;width:100%;margin:0 auto;">
      <div style="font:600 13px/1.4 ui-monospace,monospace;margin-bottom:14px;opacity:0.75;">GitHub README Preview — ${mode.toUpperCase()} MODE (896px)</div>
      <div style="text-align:center;">
        ${img('header', '100%')}
        <div style="height:12px;"></div>
        ${img('about', '100%')}
        <div style="height:12px;"></div>
        ${img('stack', '100%')}
        <div style="height:12px;"></div>
        <div style="display:flex;justify-content:space-between;gap:2%;">
          ${img('stats', '49%')}
          ${img('languages', '49%')}
        </div>
        <div style="height:12px;"></div>
        ${img('streak', '100%')}
        <div style="height:12px;"></div>
        ${img('projects-heading', '100%')}
        <div style="height:12px;"></div>
        <div style="display:flex;justify-content:space-between;gap:2%;margin-bottom:12px;">
          <a href="${config.projects[0].url}" target="_blank" style="width:49%;display:block;">${img('project-0', '100%')}</a>
          <a href="${config.projects[1].url}" target="_blank" style="width:49%;display:block;">${img('project-1', '100%')}</a>
        </div>
        <div style="display:flex;justify-content:space-between;gap:2%;margin-bottom:12px;">
          <a href="${config.projects[2].url}" target="_blank" style="width:49%;display:block;">${img('project-2', '100%')}</a>
          <a href="${config.projects[3].url}" target="_blank" style="width:49%;display:block;">${img('project-3', '100%')}</a>
        </div>
        <div style="display:flex;justify-content:space-between;gap:2%;margin-bottom:12px;">
          ${config.links.map((l, i) => `<a href="${l.url}" target="_blank" style="width:23%;display:block;">${img(`link-${i}`, '100%')}</a>`).join('')}
        </div>
        ${img('footer', '100%')}
      </div>
    </section>
  `;
}

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${config.shortName} — GitHub Profile Cards Preview</title>
</head>
<body style="margin:0;padding:28px;background:#161b22;font-family:system-ui,sans-serif;display:flex;flex-direction:column;gap:28px;">
  ${renderColumn('dark')}
  ${renderColumn('light')}
</body>
</html>`;

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/' || urlPath === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }
  if (urlPath.startsWith('/cards/') && urlPath.endsWith('.svg')) {
    const file = path.join(cardsDir, path.basename(urlPath));
    if (fs.existsSync(file)) {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
      fs.createReadStream(file).pipe(res);
      return;
    }
  }
  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://localhost:${PORT}`);
});
