// bib-fetch-request.mjs — the studio asks GitHub to download a bibliography source
// that the browser may not load itself (OneDrive/SharePoint and other servers without CORS).
//   node tools/bib-fetch-request.mjs      (run by .github/workflows/bib-fetch.yml)
// For every data/bib-requests/<id>.json: download the Zotero library or .bib link, write
// data/snapshot/bib-<id>.bib (the studio then reads it) and remove the request.
// On failure: data/bib-requests/<id>.error.txt (first line: time of the request, then the reason).
import fs from "fs";
import { snapshotFile, downloadBib } from "./bib-remote.mjs";

const dir = "data/bib-requests", snap = "data/snapshot";
if (!fs.existsSync(dir)) process.exit(0);
fs.mkdirSync(snap, { recursive: true });
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
  const req = JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8"));
  const id = String(req.id || f.replace(/\.json$/, "")).replace(/[^\w-]/g, "");
  try {
    const bib = await downloadBib({ source: req.source === "zotero" ? "zotero" : "link", link: req.link, url: req.url, secret: req.secret });
    fs.writeFileSync(snapshotFile(snap, id), bib);
    fs.rmSync(`${dir}/${id}.error.txt`, { force: true });
    console.log(`${id}: geladen (${bib.length} Zeichen)`);
  } catch (e) {
    fs.writeFileSync(`${dir}/${id}.error.txt`, `${req.at || ""}\n${e.message}\n`);
    console.log(`${id}: fehlgeschlagen – ${e.message}`);
  }
  fs.rmSync(`${dir}/${f}`);
}
