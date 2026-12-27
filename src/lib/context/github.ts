import type {
  GitHubActivityBreakdown,
  RepoBreakdown,
  RepoLanguage,
  UrlContext,
} from "@/types/dispatched";

if (typeof window !== "undefined") {
  throw new Error("src/lib/context/github.ts must only be imported on the server.");
}

const GITHUB_API_BASE = "https://api.github.com";
const GITHUB_TIMEOUT_MS = 6_000;
const MAX_README_CHARS = 3_500;
const MAX_TREE_FILES = 80;
const MAX_DEPS = 25;

const RESERVED_OWNER_PATHS = new Set([
  "about",
  "account",
  "apps",
  "collections",
  "contact",
  "dashboard",
  "enterprise",
  "events",
  "explore",
  "features",
  "gist",
  "issues",
  "login",
  "marketplace",
  "new",
  "notifications",
  "organizations",
  "orgs",
  "pricing",
  "pulls",
  "search",
  "security",
  "sessions",
  "settings",
  "signup",
  "sponsors",
  "stars",
  "team",
  "topics",
  "trending",
]);

const IGNORED_PATH_SEGMENTS = [
  "node_modules/",
  ".next/",
  ".git/",
  "dist/",
  "build/",
  "out/",
  "coverage/",
  "__pycache__/",
  ".venv/",
  "venv/",
  "vendor/",
  "target/",
];

const IGNORED_FILE_PATTERN =
  /(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|Cargo\.lock|poetry\.lock|uv\.lock|\.DS_Store|\.min\.(js|css)|\.(png|jpg|jpeg|webp|gif|svg|ico|woff2?|ttf|eot|pdf|zip|tar|gz|mp3|wav|webm|mp4))$/i;

const PRIORITY_FILE_PATTERN =
  /^(src\/|app\/|pages\/|api\/|lib\/|components\/|server\/|backend\/|frontend\/|cmd\/|pkg\/|internal\/|README\.md$|package\.json$|pyproject\.toml$|Cargo\.toml$|next\.config\.|vercel\.json$|netlify\.toml$)/i;

export type GitHubTarget =
  | { kind: "repo"; owner: string; repo: string }
  | { kind: "pr"; owner: string; repo: string; number: number }
  | { kind: "issue"; owner: string; repo: string; number: number }
  | { kind: "commit"; owner: string; repo: string; sha: string };

export function parseGitHubTargetUrl(rawUrl: string): GitHubTarget | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") {
    return null;
  }

  const parts = parsed.pathname.split("/").filter(Boolean);
  if (parts.length < 2) return null;

  const owner = parts[0];
  let repo = parts[1];
  if (RESERVED_OWNER_PATHS.has(owner.toLowerCase())) return null;
  if (repo.endsWith(".git")) {
    repo = repo.slice(0, -4);
  }
  if (!owner || !repo || !/^[a-zA-Z0-9._-]+$/.test(owner) || !/^[a-zA-Z0-9._-]+$/.test(repo)) {
    return null;
  }

  if (parts[2] === "pull" && parts[3] && /^\d+$/.test(parts[3])) {
    return { kind: "pr", owner, repo, number: Number.parseInt(parts[3], 10) };
  }
  if (parts[2] === "issues" && parts[3] && /^\d+$/.test(parts[3])) {
    return { kind: "issue", owner, repo, number: Number.parseInt(parts[3], 10) };
  }
  if (parts[2] === "commit" && parts[3] && /^[a-f0-9]{7,40}$/i.test(parts[3])) {
    return { kind: "commit", owner, repo, sha: parts[3] };
  }

  return { kind: "repo", owner, repo };
}

export function parseGitHubRepoUrl(
  rawUrl: string
): { owner: string; repo: string } | null {
  const target = parseGitHubTargetUrl(rawUrl);
  if (!target || target.kind !== "repo") return null;
  return { owner: target.owner, repo: target.repo };
}

function githubHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "DispatchedApp/1.0 (+https://github.com/krxsh007/dispatched)",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const optionalToken = process.env.GITHUB_TOKEN?.trim();
  if (optionalToken) {
    headers.Authorization = `Bearer ${optionalToken}`;
  }
  return headers;
}

async function fetchGitHubJson<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url, {
      headers: githubHeaders(),
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

async function fetchRawText(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "DispatchedApp/1.0 (+https://github.com/krxsh007/dispatched)",
      },
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const text = await response.text();
    return text.slice(0, 64_000);
  } catch {
    return null;
  }
}

function cleanReadme(markdown: string): { excerpt: string; headings: string[] } {
  const headings: string[] = [];
  const seen = new Set<string>();

  for (const line of markdown.split(/\r?\n/)) {
    const headingMatch = /^#{1,3}\s+(.+)$/.exec(line.trim());
    if (headingMatch) {
      const cleanedHeading = headingMatch[1]
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[`*_]/g, "")
        .trim();
      if (cleanedHeading.length >= 2 && cleanedHeading.length <= 100) {
        const key = cleanedHeading.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          headings.push(cleanedHeading);
          if (headings.length >= 6) break;
        }
      }
    }
  }

  const stripped = markdown
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[!\[[^\]]*\]\([^)]+\)\]\([^)]+\)/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return {
    excerpt: stripped.slice(0, MAX_README_CHARS),
    headings,
  };
}

function extractDependenciesFromPackageJson(raw: string): string[] {
  try {
    const pkg = JSON.parse(raw) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const deps = Object.keys(pkg.dependencies ?? {});
    const devDeps = Object.keys(pkg.devDependencies ?? {});
    return [...deps, ...devDeps.filter((d) => !d.startsWith("@types/"))].slice(0, MAX_DEPS);
  } catch {
    return [];
  }
}

function extractDependenciesFromPyproject(raw: string): string[] {
  const deps: string[] = [];
  const seen = new Set<string>();
  const matches = raw.matchAll(/["']([a-zA-Z0-9][a-zA-Z0-9._-]{1,40})(?:[><=!~\[;\s"'])/g);
  for (const match of matches) {
    const pkg = match[1].toLowerCase();
    if (pkg === "python" || seen.has(pkg)) continue;
    seen.add(pkg);
    deps.push(match[1]);
    if (deps.length >= MAX_DEPS) break;
  }
  return deps;
}

function extractDependenciesFromCargo(raw: string): string[] {
  const deps: string[] = [];
  const sectionMatch = /\[dependencies\]([\s\S]*?)(?:\n\[|$)/.exec(raw);
  if (!sectionMatch) return deps;
  for (const line of sectionMatch[1].split(/\r?\n/)) {
    const match = /^\s*([a-zA-Z0-9_-]+)\s*=/.exec(line);
    if (match) {
      deps.push(match[1]);
      if (deps.length >= MAX_DEPS) break;
    }
  }
  return deps;
}

function filterSourceTree(rawEntries: Array<{ path?: string; type?: string }>): string[] {
  const paths = rawEntries
    .filter((entry) => entry.type === "blob" && typeof entry.path === "string")
    .map((entry) => entry.path as string)
    .filter((filePath) => {
      if (IGNORED_PATH_SEGMENTS.some((seg) => filePath.includes(seg))) return false;
      if (IGNORED_FILE_PATTERN.test(filePath)) return false;
      return true;
    });

  // Prioritize real source/config files over miscellaneous top-level dotfiles.
  const prioritized = paths.filter((p) => PRIORITY_FILE_PATTERN.test(p));
  const rest = paths.filter((p) => !PRIORITY_FILE_PATTERN.test(p));
  return [...prioritized, ...rest].slice(0, MAX_TREE_FILES);
}

interface GitHubRepoResponse {
  full_name: string;
  name: string;
  description: string | null;
  default_branch: string;
  stargazers_count: number;
  homepage: string | null;
  topics?: string[];
  owner?: { login: string };
}

interface GitHubReadmeResponse {
  content?: string;
  encoding?: string;
}

interface GitHubCommitResponse {
  commit?: { message?: string };
}

interface GitHubTreeResponse {
  tree?: Array<{ path?: string; type?: string }>;
}

export async function fetchGitHubRepoContext(
  owner: string,
  repo: string,
  fetchPreviewImage: (candidateUrl: string, baseUrl: string) => Promise<string | null>
): Promise<UrlContext | null> {
  const repoUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const repoData = await fetchGitHubJson<GitHubRepoResponse>(repoUrl);
  if (!repoData) {
    return null;
  }

  const defaultBranch = repoData.default_branch || "main";
  const resolvedOwner = repoData.owner?.login || owner;
  const resolvedRepo = repoData.name || repo;
  const canonicalUrl = `https://github.com/${resolvedOwner}/${resolvedRepo}`;

  const [languagesRaw, readmeRaw, commitsRaw, treeRaw, previewImageDataUrl] =
    await Promise.all([
      fetchGitHubJson<Record<string, number>>(`${repoUrl}/languages`),
      fetchGitHubJson<GitHubReadmeResponse>(`${repoUrl}/readme`),
      fetchGitHubJson<GitHubCommitResponse[]>(`${repoUrl}/commits?per_page=5`),
      fetchGitHubJson<GitHubTreeResponse>(
        `${repoUrl}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`
      ),
      fetchPreviewImage(
        `https://opengraph.githubassets.com/1/${resolvedOwner}/${resolvedRepo}`,
        canonicalUrl
      ),
    ]);

  // Languages ranked by share.
  const languages: RepoLanguage[] = [];
  if (languagesRaw) {
    const entries = Object.entries(languagesRaw).filter(([, bytes]) => bytes > 0);
    const totalBytes = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
    if (totalBytes > 0) {
      for (const [name, bytes] of entries.sort((a, b) => b[1] - a[1]).slice(0, 6)) {
        const percent = Math.max(1, Math.round((bytes / totalBytes) * 100));
        languages.push({ name, percent });
      }
    }
  }

  // README excerpt + headings.
  let readmeExcerpt = "";
  let readmeHeadings: string[] = [];
  if (readmeRaw?.content && readmeRaw.encoding === "base64") {
    const decoded = Buffer.from(readmeRaw.content.replace(/\n/g, ""), "base64").toString(
      "utf8"
    );
    const cleaned = cleanReadme(decoded);
    readmeExcerpt = cleaned.excerpt;
    readmeHeadings = cleaned.headings;
  }

  // Recent commit titles (first line only).
  const recentCommits = Array.isArray(commitsRaw)
    ? commitsRaw
        .map((item) => item.commit?.message?.split(/\r?\n/)[0]?.trim() || "")
        .filter(Boolean)
        .slice(0, 5)
    : [];

  // Filtered source file tree.
  const allTreePaths = Array.isArray(treeRaw?.tree) ? treeRaw.tree : [];
  const fileTree = filterSourceTree(allTreePaths);

  // Manifest dependency extraction (supports JS/TS, Python, Rust).
  let dependencies: string[] = [];
  const rootPaths = new Set(
    allTreePaths
      .filter((entry) => entry.type === "blob" && typeof entry.path === "string")
      .map((entry) => entry.path as string)
  );
  const rawBase = `https://raw.githubusercontent.com/${resolvedOwner}/${resolvedRepo}/${encodeURIComponent(defaultBranch)}`;

  if (rootPaths.has("package.json")) {
    const raw = await fetchRawText(`${rawBase}/package.json`);
    if (raw) dependencies = extractDependenciesFromPackageJson(raw);
  } else if (rootPaths.has("pyproject.toml")) {
    const raw = await fetchRawText(`${rawBase}/pyproject.toml`);
    if (raw) dependencies = extractDependenciesFromPyproject(raw);
  } else if (rootPaths.has("Cargo.toml")) {
    const raw = await fetchRawText(`${rawBase}/Cargo.toml`);
    if (raw) dependencies = extractDependenciesFromCargo(raw);
  }

  const topics = Array.isArray(repoData.topics) ? repoData.topics.slice(0, 8) : [];

  const repoBreakdown: RepoBreakdown = {
    owner: resolvedOwner,
    repo: resolvedRepo,
    fullName: repoData.full_name || `${resolvedOwner}/${resolvedRepo}`,
    defaultBranch,
    stars: repoData.stargazers_count ?? 0,
    homepage: repoData.homepage?.trim() || null,
    topics,
    languages,
    dependencies,
    fileTree,
    recentCommits,
    readmeExcerpt,
  };

  // Meaningful headings instead of GitHub navigation chrome.
  const cleanHeadings = (
    readmeHeadings.length > 0
      ? readmeHeadings
      : [...topics, ...languages.map((l) => l.name)]
  ).slice(0, 6);

  return {
    url: canonicalUrl,
    title: repoBreakdown.fullName,
    description: repoData.description?.trim() || "",
    headings: cleanHeadings,
    previewImageDataUrl,
    repoBreakdown,
  };
}

interface GitHubPullResponse {
  number: number;
  title?: string;
  body?: string | null;
  state?: string;
  merged_at?: string | null;
  additions?: number;
  deletions?: number;
  changed_files?: number;
  user?: { login?: string };
  labels?: Array<{ name?: string }>;
  html_url?: string;
}

interface GitHubPullFileResponse {
  filename?: string;
}

interface GitHubCommitDetailResponse {
  sha?: string;
  html_url?: string;
  commit?: { message?: string; author?: { name?: string } };
  author?: { login?: string };
  stats?: { additions?: number; deletions?: number };
  files?: Array<{ filename?: string }>;
}

interface GitHubIssueResponse {
  number: number;
  title?: string;
  body?: string | null;
  state?: string;
  user?: { login?: string };
  labels?: Array<{ name?: string }>;
  html_url?: string;
}

function cleanGitHubMarkdownBody(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 2500);
}

export async function fetchGitHubActivityContext(
  target: Exclude<GitHubTarget, { kind: "repo" }>,
  fetchPreviewImage: (candidateUrl: string, baseUrl: string) => Promise<string | null>
): Promise<UrlContext | null> {
  const repoApiBase = `${GITHUB_API_BASE}/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}`;
  const fullName = `${target.owner}/${target.repo}`;
  const ogFallback = `https://opengraph.githubassets.com/1/${target.owner}/${target.repo}`;

  if (target.kind === "pr") {
    const [prData, filesRaw, previewImageDataUrl] = await Promise.all([
      fetchGitHubJson<GitHubPullResponse>(`${repoApiBase}/pulls/${target.number}`),
      fetchGitHubJson<GitHubPullFileResponse[]>(
        `${repoApiBase}/pulls/${target.number}/files?per_page=25`
      ),
      fetchPreviewImage(ogFallback, `https://github.com/${fullName}/pull/${target.number}`),
    ]);
    if (!prData?.title) return null;

    const changedFiles = Array.isArray(filesRaw)
      ? filesRaw.map((f) => f.filename || "").filter(Boolean).slice(0, 25)
      : [];
    const activityBreakdown: GitHubActivityBreakdown = {
      kind: "pr",
      owner: target.owner,
      repo: target.repo,
      fullName,
      number: prData.number,
      title: prData.title.trim(),
      state: prData.merged_at ? "merged" : prData.state || "open",
      author: prData.user?.login || undefined,
      bodyExcerpt: cleanGitHubMarkdownBody(prData.body),
      additions: prData.additions ?? 0,
      deletions: prData.deletions ?? 0,
      changedFilesCount: prData.changed_files ?? changedFiles.length,
      changedFiles,
      labels: (prData.labels ?? []).map((l) => l.name || "").filter(Boolean).slice(0, 6),
    };

    return {
      url: prData.html_url || `https://github.com/${fullName}/pull/${target.number}`,
      title: `PR #${activityBreakdown.number}: ${activityBreakdown.title}`,
      description: activityBreakdown.bodyExcerpt.slice(0, 280),
      headings: changedFiles.slice(0, 6),
      bodyExcerpt: activityBreakdown.bodyExcerpt.slice(0, 1200) || undefined,
      limitedContext: false,
      previewImageDataUrl,
      activityBreakdown,
    };
  }

  if (target.kind === "commit") {
    const [commitData, previewImageDataUrl] = await Promise.all([
      fetchGitHubJson<GitHubCommitDetailResponse>(
        `${repoApiBase}/commits/${encodeURIComponent(target.sha)}`
      ),
      fetchPreviewImage(ogFallback, `https://github.com/${fullName}/commit/${target.sha}`),
    ]);
    if (!commitData?.commit?.message) return null;

    const lines = commitData.commit.message.split(/\r?\n/);
    const title = (lines[0] || "Commit update").trim();
    const rest = cleanGitHubMarkdownBody(lines.slice(1).join("\n"));
    const changedFiles = Array.isArray(commitData.files)
      ? commitData.files.map((f) => f.filename || "").filter(Boolean).slice(0, 25)
      : [];
    const shortSha = (commitData.sha || target.sha).slice(0, 7);

    const activityBreakdown: GitHubActivityBreakdown = {
      kind: "commit",
      owner: target.owner,
      repo: target.repo,
      fullName,
      sha: shortSha,
      title,
      author: commitData.author?.login || commitData.commit.author?.name || undefined,
      bodyExcerpt: rest,
      additions: commitData.stats?.additions ?? 0,
      deletions: commitData.stats?.deletions ?? 0,
      changedFilesCount: changedFiles.length,
      changedFiles,
    };

    return {
      url: commitData.html_url || `https://github.com/${fullName}/commit/${shortSha}`,
      title: `${fullName}@${shortSha}: ${title}`,
      description: rest.slice(0, 280) || title,
      headings: changedFiles.slice(0, 6),
      bodyExcerpt: rest.slice(0, 1200) || title,
      limitedContext: false,
      previewImageDataUrl,
      activityBreakdown,
    };
  }

  const [issueData, previewImageDataUrl] = await Promise.all([
    fetchGitHubJson<GitHubIssueResponse>(`${repoApiBase}/issues/${target.number}`),
    fetchPreviewImage(ogFallback, `https://github.com/${fullName}/issues/${target.number}`),
  ]);
  if (!issueData?.title) return null;

  const activityBreakdown: GitHubActivityBreakdown = {
    kind: "issue",
    owner: target.owner,
    repo: target.repo,
    fullName,
    number: issueData.number,
    title: issueData.title.trim(),
    state: issueData.state || "open",
    author: issueData.user?.login || undefined,
    bodyExcerpt: cleanGitHubMarkdownBody(issueData.body),
    changedFiles: [],
    labels: (issueData.labels ?? []).map((l) => l.name || "").filter(Boolean).slice(0, 6),
  };

  return {
    url: issueData.html_url || `https://github.com/${fullName}/issues/${target.number}`,
    title: `Issue #${activityBreakdown.number}: ${activityBreakdown.title}`,
    description: activityBreakdown.bodyExcerpt.slice(0, 280),
    headings: activityBreakdown.labels ?? [],
    bodyExcerpt: activityBreakdown.bodyExcerpt.slice(0, 1200) || undefined,
    limitedContext: false,
    previewImageDataUrl,
    activityBreakdown,
  };
}
