// bib-remote.mjs — downloads the online sources of "Bibliografie" blocks:
//   zotero  Zotero web API (BibLaTeX, 100 entries per request); private library:
//           API key in the GitHub secret named in the block (default ZOTERO_API_KEY)
//   link    a .bib file behind a direct download link
// Used by bib-render.mjs (every build, including the daily one) and bib-fetch-request.mjs.
import { fetchZoteroBib, fetchBibLink, parseBib } from "./cite.mjs";

export const isRemote = (src) => src === "zotero" || src === "link";
export const snapshotFile = (dir, id) => `${dir}/bib-${id}.bib`;

export async function downloadBib(it) {
  if (it.source === "link") return (await fetchBibLink(it.link)).bib;
  const r = await fetchZoteroBib(it.url, { apiKey: process.env[it.secret || "ZOTERO_API_KEY"] || "" });
  if (!parseBib(r.bib).size) throw new Error("keine Einträge erhalten");
  return r.bib;
}
