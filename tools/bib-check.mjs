// bib-check.mjs — has an online bibliography source changed since the last build?
//   node tools/bib-check.mjs        (run hourly by .github/workflows/bib-check.yml)
// Downloads every Zotero library / .bib link of the story's "Bibliografie" blocks and
// compares it with the copy of the last build (data/snapshot/bib-<id>.bib).
// Prints what changed and writes changed=true|false to $GITHUB_OUTPUT.
import fs from "fs";
import { bibFingerprint } from "./cite.mjs";
import { isRemote, snapshotFile, downloadBib } from "./bib-remote.mjs";

const story = JSON.parse(fs.readFileSync("content/story.json", "utf8"));
const snap = "data/snapshot";
let changed = false;
for (const ch of story.chapters || []) for (const b of ch.blocks || []) {
  if (b.type !== "bibliography" || !isRemote(b.source || "zotero")) continue;
  const it = { ...b, source: b.source || "zotero" };
  if (!(it.source === "link" ? it.link : it.url)) continue;
  let bib;
  try { bib = await downloadBib(it); }
  catch (e) { console.log(`${b.id}: nicht erreichbar (${e.message}) – keine Änderung angenommen`); continue; }
  const file = snapshotFile(snap, b.id);
  const old = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
  if (old !== null && bibFingerprint(old) === bibFingerprint(bib)) { console.log(`${b.id}: unverändert`); continue; }
  console.log(`${b.id}: ${old === null ? "noch keine gespeicherte Fassung" : "geändert"} – neuer Build nötig`);
  changed = true;
}
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
console.log(changed ? "→ Build wird gestartet." : "→ Nichts zu tun.");
