// bib-render.mjs — builds the searchable bibliographies ("Bibliografie" blocks).
// Called by R/studio_build.R:   node tools/bib-render.mjs in.json out.json
// in:  { defaultLang, today, snapshotDir,
//        items: [{ id, source: "zotero"|"file"|"library", url, secret, bib, langs: ["de","fr"], opts }] }
// out: { html: { "<id>|<lang>": "<div class=sm-bib>…" }, warnings: [...] }
// Zotero libraries are fetched fresh on every build (web API, BibLaTeX export, 100 per
// request); the last good copy is kept in data/snapshot/bib-<id>.bib as a fallback.
// A private library needs an API key in the GitHub secret named in the block
// (default ZOTERO_API_KEY), passed to the workflow as an environment variable.
import fs from "fs";
import path from "path";
import { fetchZoteroBib, renderBibliography, parseBib } from "./cite.mjs";

const [, , inFile, outFile] = process.argv;
const job = JSON.parse(fs.readFileSync(inFile, "utf8"));
const today = job.today ? new Date(job.today + "T12:00:00") : new Date();
const snap = job.snapshotDir || "data/snapshot";
const out = { html: {}, warnings: [] };

for (const it of job.items || []) {
  let bib = it.bib || "";
  if (it.source === "zotero") {
    const file = path.join(snap, `bib-${it.id}.bib`);
    try {
      const key = process.env[it.secret || "ZOTERO_API_KEY"] || "";
      const r = await fetchZoteroBib(it.url, { apiKey: key });
      if (!parseBib(r.bib).size) throw new Error("keine Einträge erhalten");
      bib = r.bib;
      fs.mkdirSync(snap, { recursive: true });
      fs.writeFileSync(file, bib);
    } catch (e) {
      if (fs.existsSync(file)) {
        bib = fs.readFileSync(file, "utf8");
        out.warnings.push(`Bibliografie ${it.id}: Zotero nicht erreichbar (${e.message}) – letzte gespeicherte Fassung verwendet.`);
      } else out.warnings.push(`Bibliografie ${it.id}: Zotero nicht erreichbar (${e.message}) und keine Reserve vorhanden.`);
    }
  }
  for (const lang of it.langs || []) {
    out.html[`${it.id}|${lang}`] = renderBibliography(bib, { ...(it.opts || {}), id: "bib-" + it.id, lang,
      defaultLang: job.defaultLang || "de", today });
  }
}
fs.writeFileSync(outFile, JSON.stringify(out));
