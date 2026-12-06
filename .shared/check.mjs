// Shared-files drift check. Sync copies this file into each app as .shared/check.mjs; the app's CI runs
//   node .shared/check.mjs
// It reads .shared/manifest.json (written by claude-kit/shared/sync.mjs) and fails when a copied file no longer matches its
// master in claude-kit/shared. No network and no dependencies, so CI needs nothing from claude-kit at run time.
// Fix a failure by changing the master in claude-kit/shared and running sync again; never edit the copy in the app.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

export const sha256 = (text) => crypto.createHash("sha256").update(text.split("\r\n").join("\n"), "utf8").digest("hex");

// form "esm-string": the copy is `export default "<the master as a JSON string>";` (optionally after // comment lines)
export function unwrap(text, form) {
  if (!form) return text;
  if (form !== "esm-string") throw new Error(`unknown form ${form}`);
  const body = text.split("\r\n").join("\n").replace(/^(\s*\/\/[^\n]*\n)*/, "");
  const m = body.match(/^export default (".*");\s*$/s);
  if (!m) throw new Error("not `export default \"…\";`");
  return JSON.parse(m[1]);
}

export function check(appRoot) {
  const manifestPath = path.join(appRoot, ".shared", "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const problems = [];
  for (const f of manifest.files) {
    const p = path.join(appRoot, f.path);
    if (!fs.existsSync(p)) { problems.push(`${f.path}: missing (master claude-kit/shared/${f.master})`); continue; }
    let got;
    try { got = sha256(unwrap(fs.readFileSync(p, "utf8"), f.form)); } catch (e) { problems.push(`${f.path}: ${e.message}`); continue; }
    if (got !== f.sha256) problems.push(`${f.path}: differs from its master claude-kit/shared/${f.master}`);
  }
  return { count: manifest.files.length, problems };
}

// Run as a script? import.meta.main (Node 22.18+/24) says so directly. Older Node: compare real paths (Node resolves
// symlinks/junctions in import.meta.url but not in argv[1]), then plain paths, so the check never exits 0 unchecked.
const isMain = () => {
  if (typeof import.meta.main === "boolean") return import.meta.main;
  if (!process.argv[1]) return false;
  const self = fileURLToPath(import.meta.url);
  try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(self); } catch { return path.resolve(process.argv[1]) === self; }
};
if (isMain()) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const { count, problems } = check(root);
  if (problems.length) {
    console.error(`Shared files: ${problems.length} of ${count} copies drifted from claude-kit/shared:`);
    for (const p of problems) console.error("  - " + p);
    console.error("Change the master in claude-kit/shared, run `node shared/sync.mjs <this app>` there, and commit the result. Never edit a shared copy in the app.");
    process.exit(1);
  }
  console.log(`Shared files: all ${count} copies match their masters in claude-kit/shared.`);
}
