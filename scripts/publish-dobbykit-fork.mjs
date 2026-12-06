#!/usr/bin/env node
// Stages and publishes `@dobbykit/ui-sdk-core` and `@dobbykit/ui-sdk-react-native`
// from this fork without modifying tracked package.json files (keeping upstream
// merges conflict-free).
//
// Usage:
//   node scripts/publish-dobbykit-fork.mjs [--dry-run] [--version 0.1.0-dobby.1] [--tag latest]

import { execFileSync } from "node:child_process"
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { parseArgs } from "node:util"

const { values: flags } = parseArgs({
  options: {
    "dry-run": { type: "boolean", default: false },
    version: { type: "string" },
    tag: { type: "string", default: "latest" },
  },
})

const root = path.resolve(import.meta.dirname, "..")

function run(cmd, args, cwd = root) {
  execFileSync(cmd, args, { cwd, stdio: "inherit" })
}

function rewriteDir(dir, from, to) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) {
      rewriteDir(full, from, to)
    } else if (entry.endsWith(".js") || entry.endsWith(".d.ts") || entry.endsWith(".mjs")) {
      const src = readFileSync(full, "utf8")
      if (src.includes(from)) {
        writeFileSync(full, src.replaceAll(from, to))
      }
    }
  }
}

function resolveVersion(baseVersion) {
  if (flags.version) return flags.version
  const sha = execFileSync("git", ["rev-parse", "--short=8", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  }).trim()
  // Strip any existing prerelease suffix cleanly or append dobby.<sha>
  return baseVersion.includes("-") ? `${baseVersion}.dobby.${sha}` : `${baseVersion}-dobby.${sha}`
}

function applyPublishConfig(pkg) {
  const out = { ...pkg }
  if (out.publishConfig) {
    for (const [k, v] of Object.entries(out.publishConfig)) {
      if (k === "access" || k === "registry" || k === "tag") continue
      out[k] = v
    }
  }
  out.publishConfig = { access: "public" }
  delete out.devDependencies
  delete out.scripts
  return out
}

// 1. Build both packages
run("pnpm", ["--filter", "@ui-sdk/core", "build"])
run("pnpm", ["--filter", "@ui-sdk/react-native", "build"])

const corePkgRaw = JSON.parse(readFileSync(path.join(root, "packages/core/package.json"), "utf8"))
const rnPkgRaw = JSON.parse(readFileSync(path.join(root, "packages/react-native/package.json"), "utf8"))
const version = resolveVersion(corePkgRaw.version)

const stage = mkdtempSync(path.join(tmpdir(), "dobbykit-ui-sdk-"))
try {
  // 2. Stage @dobbykit/ui-sdk-core
  const coreStage = path.join(stage, "core")
  cpSync(path.join(root, "packages/core/dist"), path.join(coreStage, "dist"), { recursive: true })
  cpSync(path.join(root, "LICENSE"), path.join(coreStage, "LICENSE"))
  const corePkg = applyPublishConfig(corePkgRaw)
  corePkg.name = "@dobbykit/ui-sdk-core"
  corePkg.version = version
  corePkg.description = `${corePkgRaw.description} (Temporary @dobbykit fork until upstream ships RN fixes.)`
  corePkg.repository = {
    type: "git",
    url: "git+https://github.com/dapplelight/ui-sdk.git",
    directory: "packages/core",
  }
  corePkg.files = ["dist", "LICENSE"]
  writeFileSync(path.join(coreStage, "package.json"), `${JSON.stringify(corePkg, null, 2)}\n`)

  // 3. Stage @dobbykit/ui-sdk-react-native
  const rnStage = path.join(stage, "react-native")
  cpSync(path.join(root, "packages/react-native/dist"), path.join(rnStage, "dist"), { recursive: true })
  cpSync(path.join(root, "LICENSE"), path.join(rnStage, "LICENSE"))
  cpSync(path.join(root, "packages/react-native/README.md"), path.join(rnStage, "README.md"))
  rewriteDir(path.join(rnStage, "dist"), "@ui-sdk/core", "@dobbykit/ui-sdk-core")
  const rnPkg = applyPublishConfig(rnPkgRaw)
  rnPkg.name = "@dobbykit/ui-sdk-react-native"
  rnPkg.version = version
  rnPkg.description = `${rnPkgRaw.description} (Temporary @dobbykit fork until upstream ships @ui-sdk/react-native.)`
  rnPkg.repository = {
    type: "git",
    url: "git+https://github.com/dapplelight/ui-sdk.git",
    directory: "packages/react-native",
  }
  rnPkg.peerDependencies = { ...rnPkgRaw.peerDependencies }
  delete rnPkg.peerDependencies["@ui-sdk/core"]
  rnPkg.peerDependencies["@dobbykit/ui-sdk-core"] = version
  rnPkg.files = ["dist", "LICENSE", "README.md"]
  writeFileSync(path.join(rnStage, "package.json"), `${JSON.stringify(rnPkg, null, 2)}\n`)

  // 4. Pack or publish
  for (const [label, dir] of [
    ["@dobbykit/ui-sdk-core", coreStage],
    ["@dobbykit/ui-sdk-react-native", rnStage],
  ]) {
    console.log(`\n==> ${flags["dry-run"] ? "Dry-run packing" : "Publishing"} ${label}@${version}`)
    if (flags["dry-run"]) {
      run("npm", ["pack", "--dry-run"], dir)
    } else {
      run("npm", ["publish", "--access", "public", "--tag", flags.tag], dir)
    }
  }
} finally {
  rmSync(stage, { recursive: true, force: true })
}
