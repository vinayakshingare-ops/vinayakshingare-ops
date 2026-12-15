import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const outDir = path.join(__dirname, 'data');
const outPath = path.join(outDir, 'github.json');

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN found; skipping GitHub API fetch (cards will use sample data).');
  process.exit(0);
}

const query = `
  query($login: String!) {
    user(login: $login) {
      login
      name
      followers { totalCount }
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: STARGAZERS, direction: DESC }) {
        totalCount
        nodes {
          name
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              contributionCount
              date
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'profile-cards-fetcher'
  },
  body: JSON.stringify({ query, variables: { login: config.username } })
});

if (!res.ok) {
  const text = await res.text();
  throw new Error(`GitHub GraphQL error ${res.status}: ${text}`);
}

const json = await res.json();
if (json.errors?.length) {
  throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
}

const user = json.data?.user;
if (!user) {
  throw new Error(`GitHub user "${config.username}" not found.`);
}

const repos = user.repositories.nodes || [];
const stars = repos.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);

// Aggregate language byte sizes
const langMap = new Map();
for (const repo of repos) {
  for (const edge of repo.languages?.edges || []) {
    const name = edge.node?.name;
    if (!name) continue;
    const prev = langMap.get(name) || { name, color: edge.node.color || '#E1141A', size: 0 };
    prev.size += edge.size || 0;
    langMap.set(name, prev);
  }
}
const totalBytes = [...langMap.values()].reduce((s, l) => s + l.size, 0) || 1;
const languages = [...langMap.values()]
  .sort((a, b) => b.size - a.size)
  .map((l) => ({
    name: l.name,
    color: l.color,
    size: l.size,
    percent: (l.size / totalBytes) * 100
  }));

// Flatten calendar days to compute streaks
const weeks = user.contributionsCollection.contributionCalendar.weeks || [];
const days = weeks.flatMap((w) => w.contributionDays || []);

let longest = { count: 0, start: null, end: null };
let run = { count: 0, start: null, end: null };

for (const d of days) {
  if (d.contributionCount > 0) {
    if (run.count === 0) run.start = d.date;
    run.count += 1;
    run.end = d.date;
    if (run.count > longest.count) {
      longest = { ...run };
    }
  } else {
    run = { count: 0, start: null, end: null };
  }
}

// Current streak: count backwards from today (allow today=0 if yesterday>0)
let current = { count: 0, start: null, end: null };
let idx = days.length - 1;
if (idx >= 0 && days[idx].contributionCount === 0) {
  idx -= 1;
}
while (idx >= 0 && days[idx].contributionCount > 0) {
  if (current.count === 0) current.end = days[idx].date;
  current.start = days[idx].date;
  current.count += 1;
  idx -= 1;
}

const data = {
  fetchedAt: new Date().toISOString(),
  username: user.login,
  stats: {
    commits: user.contributionsCollection.totalCommitContributions + (user.contributionsCollection.restrictedContributionsCount || 0),
    prs: user.contributionsCollection.totalPullRequestContributions,
    issues: user.contributionsCollection.totalIssueContributions,
    stars,
    repos: user.repositories.totalCount,
    followers: user.followers.totalCount
  },
  languages,
  calendar: {
    totalContributions: user.contributionsCollection.contributionCalendar.totalContributions,
    weeks,
    currentStreak: current,
    longestStreak: longest
  }
};

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(data, null, 2));
console.log(`Saved GitHub data for ${user.login} to ${path.relative(rootDir, outPath)}`);
