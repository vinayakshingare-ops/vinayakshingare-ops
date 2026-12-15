import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const digestsDir = path.join(rootDir, 'digest', 'archive');
const tilDir = path.join(rootDir, 'til');
const indexPath = path.join(rootDir, 'digest', 'README.md');

const today = new Date().toISOString().slice(0, 10);
const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);

async function fetchHnStories() {
  const url = 'https://hn.algolia.com/api/v1/search_by_date?tags=story&query=AI%20OR%20Python%20OR%20TypeScript&hitsPerPage=8';
  const res = await fetch(url, { headers: { 'User-Agent': 'daily-tech-digest' } });
  if (!res.ok) throw new Error(`HN API error: ${res.status}`);
  const data = await res.json();
  return (data.hits || [])
    .filter((h) => h.title && (h.url || h.objectID))
    .slice(0, 6)
    .map((h) => ({
      title: h.title.replace(/\|/g, '-'),
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      points: h.points ?? 0
    }));
}

async function fetchTrendingRepos() {
  const url = `https://api.github.com/search/repositories?q=topic:ai+created:>${weekAgo}&sort=stars&order=desc&per_page=5`;
  const headers = { 'User-Agent': 'daily-tech-digest', 'Accept': 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`GitHub Search API error: ${res.status}`);
  const data = await res.json();
  return (data.items || []).slice(0, 5).map((r) => ({
    name: r.full_name,
    url: r.html_url,
    stars: r.stargazers_count,
    desc: (r.description || 'No description').replace(/\|/g, '-').slice(0, 100)
  }));
}

function collectTils() {
  if (!fs.existsSync(tilDir)) return [];
  const files = fs.readdirSync(tilDir).filter((f) => f.endsWith('.md')).sort().reverse();
  return files.slice(0, 10).map((file) => {
    const raw = fs.readFileSync(path.join(tilDir, file), 'utf8');
    const heading = raw.split(/\r?\n/).find((l) => l.startsWith('# '));
    const title = heading ? heading.replace(/^#\s+/, '').trim() : file.replace(/\.md$/, '');
    return { title, path: `../til/${file}` };
  });
}

function collectRecentDigests() {
  if (!fs.existsSync(digestsDir)) return [];
  return fs.readdirSync(digestsDir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .reverse()
    .slice(0, 10);
}

async function main() {
  fs.mkdirSync(digestsDir, { recursive: true });
  fs.mkdirSync(tilDir, { recursive: true });

  const [stories, repos] = await Promise.all([fetchHnStories(), fetchTrendingRepos()]);

  const digestMd = [
    `# Tech & AI Digest — ${today}`,
    '',
    '## Top Hacker News (AI / Python / TypeScript)',
    ...stories.map((s) => `- [${s.title}](${s.url}) (${s.points} pts)`),
    '',
    '## Rising AI Repositories on GitHub',
    ...repos.map((r) => `- [**${r.name}**](${r.url}) — ★ ${r.stars} · ${r.desc}`),
    ''
  ].join('\n');

  fs.writeFileSync(path.join(digestsDir, `${today}.md`), digestMd, 'utf8');

  const tils = collectTils();
  const digests = collectRecentDigests();

  const indexMd = [
    '# Daily Tech & AI Digest + TIL',
    '',
    `> Last updated: **${today}** (automated via GitHub Actions)`,
    '',
    "## Today's AI & Dev Picks",
    ...stories.slice(0, 5).map((s) => `- [${s.title}](${s.url})`),
    '',
    '## Rising AI Repos',
    ...repos.slice(0, 5).map((r) => `- [**${r.name}**](${r.url}) (★ ${r.stars}) — ${r.desc}`),
    '',
    '## Recent TIL Notes',
    ...(tils.length ? tils.map((t) => `- [${t.title}](${t.path})`) : ['- Add markdown notes in `til/` to list them here.']),
    '',
    '## Daily Archive',
    ...digests.map((d) => `- [${d.replace(/\.md$/, '')}](archive/${d})`),
    ''
  ].join('\n');

  fs.writeFileSync(indexPath, indexMd, 'utf8');
  console.log(`Updated digest/archive/${today}.md and digest/README.md (${stories.length} stories, ${repos.length} repos, ${tils.length} TILs).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
