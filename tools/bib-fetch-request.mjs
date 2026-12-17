// bib-fetch-request.mjs — the studio asks GitHub to download a bibliography source
// that the browser may not load itself (OneDrive/SharePoint and other servers without CORS).
//   node tools/bib-fetch-request.mjs      (run by .github/workflows/bib-fetch.yml)
// For every data/bib-requests/<id>.json: download the Zotero library or .bib link, write
// data/snapshot/bib-<id>.bib and remove the request. The answer for the studio (always
// written, also when the file did not change): data/bib-requests/<id>.done.txt or
// <id>.error.txt – first line: time of the request, then details.
// Started by hand («Run workflow»): every Zotero library and .bib link of content/story.json.
import fs from "fs";
import { snapshotFile, downloadBib, isRemote } from "./bib-remote.mjs";

const dir = "data/bib-requests", snap = "data/snapshot";
fs.mkdirSync(snap, { recursive: true });
if (process.env.FETCH_ALL === "true") {
  const story = JSON.parse(fs.readFileSync("content/story.json", "utf8"));
  let n = 0;
  for (const ch of story.chapters || []) for (const b of ch.blocks || []) {
    const source = b.source || "zotero";
    if (b.type !== "bibliography" || !isRemote(source) || !(source === "link" ? b.link : b.url)) continue;
    n++;
    try {
      const bib = await downloadBib({ ...b, source });
      fs.writeFileSync(snapshotFile(snap, b.id), bib);
      console.log(`${b.id}: geladen (${bib.length} Zeichen)`);
    } catch (e) { console.log(`${b.id}: fehlgeschlagen – ${e.message}`); process.exitCode = 1; }
  }
  if (!n) console.log("Keine Bibliografie mit Link oder Zotero in content/story.json (gespeicherter Stand).");
}
if (!fs.existsSync(dir)) process.exit();
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
  const req = JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8"));
  const id = String(req.id || f.replace(/\.json$/, "")).replace(/[^\w-]/g, "");
  try {
    const bib = await downloadBib({ source: req.source === "zotero" ? "zotero" : "link", link: req.link, url: req.url, secret: req.secret });
    fs.writeFileSync(snapshotFile(snap, id), bib);
    fs.rmSync(`${dir}/${id}.error.txt`, { force: true });
    fs.writeFileSync(`${dir}/${id}.done.txt`, `${req.at || ""}\n${bib.length} Zeichen\n`);
    console.log(`${id}: geladen (${bib.length} Zeichen)`);
  } catch (e) {
    fs.rmSync(`${dir}/${id}.done.txt`, { force: true });
    fs.writeFileSync(`${dir}/${id}.error.txt`, `${req.at || ""}\n${e.message}\n`);
    console.log(`${id}: fehlgeschlagen – ${e.message}`);
  }
  fs.rmSync(`${dir}/${f}`);
}
