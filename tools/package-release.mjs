import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const RUNTIME_FILES = ["README.md"];
const RUNTIME_DIRS = ["lang", "scripts", "styles", "templates"];

function parseArgs(argv) {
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

function inferRepoFromUrl(url) {
  if (typeof url !== "string") return "";
  const match = url.match(/github\.com\/([^/]+\/[^/]+?)(?:\.git|\/|$)/i);
  return match ? match[1] : "";
}

function main() {
  const rootDir = process.cwd();
  const args = parseArgs(process.argv.slice(2));
  const manifestPath = path.join(rootDir, "module.json");
  const baseManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

  const refTag = (process.env.GITHUB_REF_NAME || "").replace(/^v/i, "").trim();
  const rawVersion = (args.version || process.env.INPUT_VERSION || refTag || baseManifest.version || "1.0.0")
    .replace(/^v/i, "")
    .trim();
  const repo = (args.repo || process.env.GITHUB_REPOSITORY || inferRepoFromUrl(baseManifest.url) || "boss-encounter/boss-encounter")
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .trim();

  const outDir = path.resolve(rootDir, args.out || "dist");
  const stageDir = path.join(outDir, "stage");
  const zipPath = path.join(outDir, "boss-encounter.zip");
  const outManifestPath = path.join(outDir, "module.json");

  fs.rmSync(stageDir, { recursive: true, force: true });
  fs.rmSync(zipPath, { force: true });
  fs.mkdirSync(stageDir, { recursive: true });

  const releaseManifest = {
    ...baseManifest,
    version: rawVersion,
    url: `https://github.com/${repo}`,
    manifest: `https://github.com/${repo}/releases/latest/download/module.json`,
    download: `https://github.com/${repo}/releases/download/v${rawVersion}/boss-encounter.zip`
  };

  const manifestJson = `${JSON.stringify(releaseManifest, null, 2)}\n`;
  fs.writeFileSync(outManifestPath, manifestJson, "utf8");
  fs.writeFileSync(path.join(stageDir, "module.json"), manifestJson, "utf8");

  for (const file of RUNTIME_FILES) {
    const src = path.join(rootDir, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(stageDir, file));
    }
  }

  for (const dir of RUNTIME_DIRS) {
    const src = path.join(rootDir, dir);
    if (fs.existsSync(src)) {
      fs.cpSync(src, path.join(stageDir, dir), { recursive: true });
    }
  }

  if (process.platform === "win32") {
    const stageWildcard = path.join(stageDir, "*");
    execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `Compress-Archive -Path '${stageWildcard.replace(/'/g, "''")}' -DestinationPath '${zipPath.replace(/'/g, "''")}' -Force`
      ],
      { stdio: "inherit" }
    );
  } else {
    execFileSync("zip", ["-r", "-q", zipPath, "."], { cwd: stageDir, stdio: "inherit" });
  }

  fs.rmSync(stageDir, { recursive: true, force: true });

  const zipStat = fs.statSync(zipPath);
  if (!zipStat.isFile() || zipStat.size <= 0) {
    throw new Error(`Release archive was not created properly at ${zipPath}`);
  }

  console.log(
    JSON.stringify(
      {
        version: rawVersion,
        repo,
        manifest: outManifestPath,
        zip: zipPath,
        zipBytes: zipStat.size
      },
      null,
      2
    )
  );
}

main();
