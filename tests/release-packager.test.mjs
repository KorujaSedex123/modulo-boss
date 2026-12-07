import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  DEFAULT_REPO,
  resolveReleaseConfig,
  buildReleaseManifest,
  packageRelease
} from "../tools/package-release.mjs";

const BASE_MANIFEST = {
  id: "boss-encounter",
  title: "Boss Encounter",
  version: "1.0.0",
  url: `https://github.com/${DEFAULT_REPO}`,
  manifest: `https://github.com/${DEFAULT_REPO}/releases/latest/download/module.json`,
  download: `https://github.com/${DEFAULT_REPO}/releases/latest/download/boss-encounter.zip`
};

test("buildReleaseManifest targets KorujaSedex123/modulo-boss by default and strips leading v", () => {
  const manifest = buildReleaseManifest(BASE_MANIFEST, { version: "v1.2.3" });
  assert.equal(manifest.version, "1.2.3");
  assert.equal(manifest.url, "https://github.com/KorujaSedex123/modulo-boss");
  assert.equal(
    manifest.manifest,
    "https://github.com/KorujaSedex123/modulo-boss/releases/latest/download/module.json"
  );
  assert.equal(
    manifest.download,
    "https://github.com/KorujaSedex123/modulo-boss/releases/download/v1.2.3/boss-encounter.zip"
  );
});

test("buildReleaseManifest supports custom repo and prerelease semver and rejects invalid semver", () => {
  const custom = buildReleaseManifest(BASE_MANIFEST, {
    version: "v2.0.0-rc.1",
    repo: "CustomOrg/custom-boss"
  });
  assert.equal(custom.version, "2.0.0-rc.1");
  assert.equal(custom.url, "https://github.com/CustomOrg/custom-boss");
  assert.equal(
    custom.manifest,
    "https://github.com/CustomOrg/custom-boss/releases/latest/download/module.json"
  );
  assert.equal(
    custom.download,
    "https://github.com/CustomOrg/custom-boss/releases/download/v2.0.0-rc.1/boss-encounter.zip"
  );

  assert.throws(
    () => buildReleaseManifest(BASE_MANIFEST, { version: "not-semver" }),
    /Invalid semantic version/
  );
});

test("resolveReleaseConfig prioritizes argv over env over baseManifest", () => {
  const config = resolveReleaseConfig({
    rootDir: process.cwd(),
    argv: ["--version", "v3.1.4", "--repo", "MyUser/my-repo", "--out", "custom-dist", "--dry-run"],
    env: { INPUT_VERSION: "v9.9.9", GITHUB_REPOSITORY: "EnvUser/env-repo" },
    baseManifest: BASE_MANIFEST
  });

  assert.equal(config.rawVersion, "3.1.4");
  assert.equal(config.repo, "MyUser/my-repo");
  assert.equal(config.dryRun, true);
  assert.equal(config.outDir, path.resolve(process.cwd(), "custom-dist"));
});

test("packageRelease with dryRun: true validates without emitting files", () => {
  const tmpOut = path.join(os.tmpdir(), `boss-dryrun-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  const result = packageRelease({
    rootDir: process.cwd(),
    version: "v1.0.5",
    outDir: tmpOut,
    dryRun: true
  });

  assert.equal(result.dryRun, true);
  assert.equal(result.version, "1.0.5");
  assert.equal(result.repo, DEFAULT_REPO);
  assert.equal(fs.existsSync(tmpOut), false);
  assert.ok(result.stagedDirs.includes("scripts"));
  assert.ok(result.stagedDirs.includes("lang"));
});

test("packageRelease builds module.json and non-empty boss-encounter.zip in temp directory and rejects invalid semver", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "boss-release-test-"));
  try {
    const result = packageRelease({
      rootDir: process.cwd(),
      version: "v1.4.0",
      outDir: tmpDir,
      dryRun: false
    });

    assert.equal(result.dryRun, false);
    assert.equal(result.version, "1.4.0");
    assert.ok(fs.existsSync(result.manifest));
    assert.ok(fs.existsSync(result.zip));
    assert.ok(result.zipBytes > 0);
    assert.equal(fs.existsSync(path.join(tmpDir, "stage")), false);

    const emittedManifest = JSON.parse(fs.readFileSync(result.manifest, "utf8"));
    assert.equal(emittedManifest.version, "1.4.0");
    assert.equal(
      emittedManifest.download,
      "https://github.com/KorujaSedex123/modulo-boss/releases/download/v1.4.0/boss-encounter.zip"
    );

    assert.throws(
      () =>
        packageRelease({
          rootDir: process.cwd(),
          version: "not-semver",
          outDir: tmpDir
        }),
      /Invalid semantic version/
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("resolveReleaseConfig ignores branch GITHUB_REF_NAME like main and reads tag GITHUB_REF_NAME", () => {
  const branchConfig = resolveReleaseConfig({
    rootDir: process.cwd(),
    env: {
      GITHUB_REF_TYPE: "branch",
      GITHUB_REF_NAME: "main",
      INPUT_VERSION: ""
    },
    baseManifest: BASE_MANIFEST
  });
  assert.equal(branchConfig.rawVersion, "1.0.0");

  const tagConfig = resolveReleaseConfig({
    rootDir: process.cwd(),
    env: {
      GITHUB_REF_TYPE: "tag",
      GITHUB_REF_NAME: "v1.2.3",
      INPUT_VERSION: ""
    },
    baseManifest: BASE_MANIFEST
  });
  assert.equal(tagConfig.rawVersion, "1.2.3");
});
