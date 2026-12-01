/* Images d'aperçu (1200 × 630) des pages thème, candidat et duel. Usage : node apercus.cjs <dossier publié> <og-jobs.json>
   Une image n'est refaite que si son texte a changé (og/manifeste.json). Nécessite Playwright. */
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const [out, jobsFile] = process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(jobsFile, "utf8"));
const dir = path.join(out, "og"); fs.mkdirSync(dir, {recursive: true});
const manFile = path.join(dir, "manifeste.json");
let man = {}; try { man = JSON.parse(fs.readFileSync(manFile, "utf8")); } catch (e) {}
const key = (j) => crypto.createHash("sha1").update(JSON.stringify([j.eyebrow, j.title, j.sub, 2])).digest("hex").slice(0, 12);
const todo = jobs.filter(j => man[j.file] !== key(j) || !fs.existsSync(path.join(out, j.file)));
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const tpl = (j) => `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@700;800&family=Atkinson+Hyperlegible:wght@400;700&display=swap">
<style>html,body{margin:0;width:1200px;height:630px}body{background:#eef1f4;font-family:"Atkinson Hyperlegible",sans-serif;color:#15202b;display:flex}
.c{margin:48px;flex:1;background:#fff;border:1px solid #d5dbe2;border-radius:28px;padding:56px 64px;display:flex;flex-direction:column;justify-content:space-between}
.top{display:flex;align-items:center;gap:16px;font-family:Archivo,sans-serif;font-weight:800;font-size:30px}
.logo{width:58px;height:58px;border-radius:14px;background:#264a6e;color:#fff;display:grid;place-items:center;font-size:19px}
.e{font-size:24px;letter-spacing:.12em;text-transform:uppercase;color:#566271;font-weight:700}
h1{font-family:Archivo,sans-serif;font-weight:800;font-size:${j.title.length > 34 ? 58 : 76}px;line-height:1.05;margin:14px 0 0;letter-spacing:-.01em}
.s{font-size:32px;color:#264a6e;font-weight:700}</style></head><body><div class="c">
<div class="top"><span class="logo">2027</span>Comparateur présidentielle</div>
<div><div class="e">${esc(j.eyebrow)}</div><h1>${esc(j.title)}</h1></div>
<div class="s">${esc(j.sub)}</div></div></body></html>`;
(async () => {
  if (!todo.length) { console.log("images d'aperçu à jour"); return; }
  const {chromium} = require("playwright");
  const b = await chromium.launch(); const p = await b.newPage({viewport: {width: 1200, height: 630}});
  for (const j of todo) { await p.setContent(tpl(j), {waitUntil: "networkidle"}); await p.screenshot({path: path.join(out, j.file), type: "png"}); man[j.file] = key(j); }
  await b.close();
  fs.writeFileSync(manFile, JSON.stringify(man, null, 1));
  console.log(`${todo.length} images d'aperçu refaites`);
})();
