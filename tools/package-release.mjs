import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const DEFAULT_REPO = "KorujaSedex123/modulo-boss";
export const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
export const RUNTIME_FILES = Object.freeze(["README.md", "CHANGELOG.md", "LICENSE"]);
export const RUNTIME_DIRS = Object.freeze(["lang", "scripts", "styles", "templates"]);

export function parseArgs(argv = []) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        args[key] = next;
        i += 1;
      } else {
        args[key] = "true";
      }
    }
  }
  return args;
}

export function inferRepoFromUrl(url) {
  if (typeof url !== "string") return "";
  const match = url.match(/github\.com\/([^/]+\/[^/]+?)(?:\.git|\/|$)/i);
  return match ? match[1] : "";
}

function normalizeVersion(raw) {
  const clean = String(raw ?? "")
    .replace(/^v/i, "")
    .trim();
  if (!SEMVER_RE.test(clean)) {
    throw new Error(`Invalid semantic version "${raw}". Expected X.Y.Z or X.Y.Z-prerelease.`);
  }
  return clean;
}

function normalizeRepo(raw, fallbackUrl = "") {
  const candidate = String(raw || inferRepoFromUrl(fallbackUrl) || DEFAULT_REPO)
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/^\/+|\/+$/g, "")
    .trim();
  if (!candidate || !candidate.includes("/")) {
    throw new Error(`Invalid GitHub repository slug "${candidate}". Expected "owner/repo".`);
  }
  return candidate;
}

export function resolveReleaseConfig({
  rootDir = process.cwd(),
  argv = [],
  env = process.env,
  baseManifest = null,
  version = undefined,
  repo = undefined,
  outDir = undefined,
  dryRun = undefined
} = {}) {
  const resolvedRoot = path.resolve(rootDir);
  const args = parseArgs(argv);
  const manifestPath = path.join(resolvedRoot, "module.json");
  const loadedManifest = baseManifest ?? JSON.parse(fs.readFileSync(manifestPath, "utf8"));

  const inputVersion = String(env?.INPUT_VERSION ?? "").trim();
  const refType = String(env?.GITHUB_REF_TYPE ?? "").trim().toLowerCase();
  const rawRefName = String(env?.GITHUB_REF_NAME ?? "").trim();
  const cleanRef = rawRefName.replace(/^v/i, "").trim();
  const refTag = refType === "tag" || (!refType && SEMVER_RE.test(cleanRef)) ? cleanRef : "";

  const rawVersion = normalizeVersion(
    version ?? args.version ?? (inputVersion || refTag || loadedManifest.version || "1.0.0")
  );
  const resolvedRepo = normalizeRepo(
    repo ?? args.repo ?? env?.GITHUB_REPOSITORY ?? inferRepoFromUrl(loadedManifest.url),
    loadedManifest.url
  );
  const resolvedOutDir = path.resolve(resolvedRoot, outDir ?? args.out ?? "dist");
  const isDryRun =
    dryRun !== undefined
      ? Boolean(dryRun)
      : args["dry-run"] === "true" || args.dryRun === "true";

  return {
    rootDir: resolvedRoot,
    baseManifest: loadedManifest,
    rawVersion,
    repo: resolvedRepo,
    outDir: resolvedOutDir,
    dryRun: isDryRun,
    manifestPath: path.join(resolvedOutDir, "module.json"),
    zipPath: path.join(resolvedOutDir, "boss-encounter.zip")
  };
}

export function buildReleaseManifest(baseManifest, { version, repo } = {}) {
  if (!baseManifest || typeof baseManifest !== "object") {
    throw new Error("baseManifest must be an object.");
  }
  const rawVersion = normalizeVersion(version ?? baseManifest.version ?? "1.0.0");
  const cleanRepo = normalizeRepo(repo, baseManifest.url);

  return {
    ...baseManifest,
    version: rawVersion,
    url: `https://github.com/${cleanRepo}`,
    manifest: `https://github.com/${cleanRepo}/releases/latest/download/module.json`,
    download: `https://github.com/${cleanRepo}/releases/download/v${rawVersion}/boss-encounter.zip`
  };
}

export function packageRelease(options = {}) {
  const config = resolveReleaseConfig(options);
  const releaseManifest = buildReleaseManifest(config.baseManifest, {
    version: config.rawVersion,
    repo: config.repo
  });

  const stagedFiles = RUNTIME_FILES.filter((file) =>
    fs.existsSync(path.join(config.rootDir, file))
  );
  const stagedDirs = RUNTIME_DIRS.filter((dir) =>
    fs.existsSync(path.join(config.rootDir, dir))
  );

  if (!stagedDirs.includes("scripts")) {
    throw new Error(`Required runtime directory "scripts" not found in ${config.rootDir}`);
  }

  if (config.dryRun) {
    return {
      dryRun: true,
      version: config.rawVersion,
      repo: config.repo,
      manifest: config.manifestPath,
      zip: config.zipPath,
      stagedFiles,
      stagedDirs,
      releaseManifest
    };
  }

  const stageDir = path.join(config.outDir, "stage");
  fs.rmSync(stageDir, { recursive: true, force: true });
  fs.rmSync(config.zipPath, { force: true });
  fs.mkdirSync(stageDir, { recursive: true });

  const manifestJson = `${JSON.stringify(releaseManifest, null, 2)}\n`;
  fs.writeFileSync(config.manifestPath, manifestJson, "utf8");
  fs.writeFileSync(path.join(stageDir, "module.json"), manifestJson, "utf8");

  for (const file of stagedFiles) {
    fs.copyFileSync(path.join(config.rootDir, file), path.join(stageDir, file));
  }

  for (const dir of stagedDirs) {
    fs.cpSync(path.join(config.rootDir, dir), path.join(stageDir, dir), { recursive: true });
  }

  if (process.platform === "win32") {
    const stageWildcard = path.join(stageDir, "*");
    execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `Compress-Archive -Path '${stageWildcard.replace(/'/g, "''")}' -DestinationPath '${config.zipPath.replace(/'/g, "''")}' -Force`
      ],
      { stdio: "pipe" }
    );
  } else {
    execFileSync("zip", ["-r", "-q", config.zipPath, "."], { cwd: stageDir, stdio: "pipe" });
  }

  fs.rmSync(stageDir, { recursive: true, force: true });

  const zipStat = fs.statSync(config.zipPath);
  if (!zipStat.isFile() || zipStat.size <= 0) {
    throw new Error(`Release archive was not created properly at ${config.zipPath}`);
  }

  return {
    dryRun: false,
    version: config.rawVersion,
    repo: config.repo,
    manifest: config.manifestPath,
    zip: config.zipPath,
    zipBytes: zipStat.size,
    stagedFiles,
    stagedDirs,
    releaseManifest
  };
}

function main() {
  const result = packageRelease({
    rootDir: process.cwd(),
    argv: process.argv.slice(2),
    env: process.env
  });
  console.log(JSON.stringify(result, null, 2));
}

const isCliEntry =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCliEntry) {
  main();
}
