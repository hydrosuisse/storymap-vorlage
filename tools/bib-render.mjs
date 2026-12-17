// bib-render.mjs — builds the searchable bibliographies ("Bibliografie" blocks).
// Called by R/studio_build.R:   node tools/bib-render.mjs in.json out.json
// in:  { defaultLang, today, snapshotDir,
//        items: [{ id, source: "zotero"|"link"|"file"|"library", url, link, secret, bib, langs: ["de","fr"], opts }] }
// out: { html: { "<id>|<lang>": "<div class=sm-bib>…" }, warnings: [...] }
// Zotero libraries and .bib links are downloaded fresh on every build (tools/bib-remote.mjs);
// the last good copy is kept in data/snapshot/bib-<id>.bib as a fallback. The hourly
// workflow bib-check.yml compares the source with that copy and starts a build on changes.
import fs from "fs";
import path from "path";
import { renderBibliography } from "./cite.mjs";
import { isRemote, snapshotFile, downloadBib } from "./bib-remote.mjs";

const [, , inFile, outFile] = process.argv;
const job = JSON.parse(fs.readFileSync(inFile, "utf8"));
const today = job.today ? new Date(job.today + "T12:00:00") : new Date();
const snap = job.snapshotDir || "data/snapshot";
const out = { html: {}, warnings: [] };

for (const it of job.items || []) {
  let bib = it.bib || "";
  if (isRemote(it.source)) {
    const file = snapshotFile(snap, it.id), what = it.source === "link" ? "Link" : "Zotero";
    try {
      bib = await downloadBib(it);
      fs.mkdirSync(snap, { recursive: true });
      fs.writeFileSync(file, bib);
    } catch (e) {
      if (fs.existsSync(file)) {
        bib = fs.readFileSync(file, "utf8");
        out.warnings.push(`Bibliografie ${it.id}: ${what} nicht erreichbar (${e.message}) – letzte gespeicherte Fassung verwendet.`);
      } else out.warnings.push(`Bibliografie ${it.id}: ${what} nicht erreichbar (${e.message}) und keine Reserve vorhanden.`);
    }
  }
  for (const lang of it.langs || []) {
    out.html[`${it.id}|${lang}`] = renderBibliography(bib, { ...(it.opts || {}), id: "bib-" + it.id, lang,
      defaultLang: job.defaultLang || "de", today });
  }
}
fs.writeFileSync(outFile, JSON.stringify(out));
