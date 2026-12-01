#!/usr/bin/env python3
"""Pages statiques pour les moteurs de recherche et le partage.

Usage : pages.py <accueil.html> <dossier publié> <resume.json>

Écrit :
  assets/site.<empreinte>.css et assets/app.<empreinte>.js  (style et script de la page, partagés)
  themes/<id>/index.html, candidats/<id>/index.html, duels/<a>-et-<b>/index.html
  sitemap.xml
Chaque page a son titre, sa description, son adresse canonique et son image d'aperçu,
un court contenu lisible sans JavaScript, puis charge l'application sur la bonne vue.
"""
import hashlib, html, json, os, re, shutil, sys, unicodedata
from itertools import combinations

SITE = "https://llilian7.github.io/presidentielle-2027/"
src, out, resume = sys.argv[1:4]
page = open(src, encoding="utf-8").read()
D = json.load(open(resume, encoding="utf-8"))
E = lambda s: html.escape(str(s), quote=True)

# --- Style et script partagés
head_part, body_part = page.split("</style>", 1)
css = head_part.split("<style>", 1)[1]
fonts = "\n".join(l for l in head_part.splitlines() if l.startswith("<link "))
js = body_part[body_part.rindex("<script>") + 8: body_part.rindex("</script>")]
before_app = body_part[: body_part.index('<div id="app"></div>')].strip()
assets = os.path.join(out, "assets")
if os.path.isdir(assets): shutil.rmtree(assets)
os.makedirs(assets)
def asset(name, ext, content):
    h = hashlib.sha1(content.encode("utf-8")).hexdigest()[:10]
    fn = f"{name}.{h}.{ext}"
    open(os.path.join(assets, fn), "w", encoding="utf-8").write(content)
    return "assets/" + fn
CSS_PATH, JS = asset("site", "css", css), asset("app", "js", js)
STATIC_CSS = ".static{max-width:900px;margin:0 auto;padding:24px var(--gut);display:grid;gap:14px}.static ul{padding-left:1.2em;display:grid;gap:4px}"

cands = {c["id"]: c for c in D["candidats"]}
themes = D["themes"]
R = {}
for r in D["reponses"]: R[(r["candidat"], r["theme"], r["question"])] = r
def known(cid, tid, k): r = R.get((cid, tid, k)); return r and r["statut"] == "2027"
def last(c): return c.get("tri") or " ".join(c["nom"].split(" ")[1:])
def plain(s): return unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()
def slug_last(c): return re.sub(r"[^a-z]+", "-", plain(last(c))).strip("-")
order = sorted(D["candidats"], key=lambda c: plain(last(c)))

def write(rel, *, title, desc, route, body, og):
    depth = rel.count("/")
    up = "../" * depth
    url = SITE + rel
    doc = f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{E(title)}</title>
<meta name="description" content="{E(desc)}">
<link rel="canonical" href="{E(url)}">
<meta property="og:title" content="{E(title)}">
<meta property="og:description" content="{E(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="{E(url)}">
<meta property="og:image" content="{E(SITE + og)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="fr_FR">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#264a6e">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22%3E%3Crect width=%2232%22 height=%2232%22 rx=%227%22 fill=%22%23264a6e%22/%3E%3Ctext x=%2216%22 y=%2221%22 font-size=%2211%22 font-family=%22sans-serif%22 font-weight=%22700%22 fill=%22white%22 text-anchor=%22middle%22%3E2027%3C/text%3E%3C/svg%3E">
{fonts}
<link rel="stylesheet" href="{up}{CSS_PATH}">
<style>{STATIC_CSS}</style>
</head>
<body>
{before_app}
<div id="app"><main class="static">{body}
<p><a href="{up}">Comparateur Présidentielle 2027 : les mêmes questions à chaque candidat →</a></p></main></div>
<script>window.ROUTE = {json.dumps(route)};</script>
<script src="{up}{JS}"></script>
</body>
</html>
"""
    path = os.path.join(out, rel)
    os.makedirs(path, exist_ok=True)
    open(os.path.join(path, "index.html"), "w", encoding="utf-8").write(doc)
    return url

urls, og_jobs = [SITE], []
for d in ("themes", "candidats", "duels"):
    if os.path.isdir(os.path.join(out, d)): shutil.rmtree(os.path.join(out, d))

# --- Thèmes
for t in themes:
    qs = t["questions"]
    names = ", ".join(c["nom"] for c in order[:4])
    sujets = ", ".join((q["court"] or q["sujet"].split(" (")[0]).lower() for q in qs[:4])
    desc = f"{t['nom']} : les réponses des {len(cands)} candidats à la présidentielle 2027 à {len(qs)} questions ({sujets}…), avec chiffres, sources et faisabilité."
    lis = "".join(f"<li>{E(q['question'])}</li>" for q in qs)
    body = f"<span class=\"eyebrow\">Thème · Présidentielle 2027</span><h1>{E(t['nom'])} : les positions des candidats</h1><p>{E(desc)}</p><h2>Les questions</h2><ul>{lis}</ul>"
    og = f"og/theme-{t['id']}.png"
    urls.append(write(f"themes/{t['id']}/", title=f"{t['nom']} : les positions des candidats · Présidentielle 2027", desc=desc, route=f"theme-{t['id']}", body=body, og=og))
    og_jobs.append({"file": og, "eyebrow": "Thème · Présidentielle 2027", "title": t["nom"], "sub": f"{len(qs)} questions, les réponses des {len(cands)} candidats"})

# --- Candidats
total_q = sum(len(t["questions"]) for t in themes)
for c in D["candidats"]:
    n = sum(1 for t in themes for q in t["questions"] if known(c["id"], t["id"], q["index"]))
    desc = f"{c['nom']} ({c['parti']}) : ses positions pour la présidentielle 2027, thème par thème. {n} réponses sur {total_q} questions, avec sources et faisabilité."
    blocks = []
    for t in themes:
        lis = "".join(f"<li><b>{E(q['court'] or q['sujet'].split(' (')[0])}</b> : {E(R[(c['id'], t['id'], q['index'])]['reponse'])}</li>" for q in t["questions"] if known(c["id"], t["id"], q["index"]) and R[(c["id"], t["id"], q["index"])]["reponse"])
        if lis: blocks.append(f"<h2>{E(t['nom'])}</h2><ul>{lis}</ul>")
    body = f"<span class=\"eyebrow\">{E(c['parti'])}</span><h1>{E(c['nom'])} : ses positions pour 2027</h1><p>{E(desc)}</p>{''.join(blocks)}"
    og = f"og/candidat-{c['id']}.png"
    urls.append(write(f"candidats/{c['id']}/", title=f"{c['nom']} : ses positions pour 2027 · Présidentielle 2027", desc=desc, route=f"candidat-{c['id']}", body=body, og=og))
    og_jobs.append({"file": og, "eyebrow": c["parti"], "title": c["nom"], "sub": f"Ses positions thème par thème · {n} réponses sur {total_q} questions"})

# --- Duels (ordre alphabétique des noms de famille dans l'adresse)
for a, b in combinations(order, 2):
    com = opp = 0
    for p in D["points"]:
        x, y = p["positions"].get(a["id"]), p["positions"].get(b["id"])
        if x and y:
            if x["position"] == y["position"]: com += 1
            else: opp += 1
    A, B = last(a), last(b)
    desc = f"{a['nom']} ou {b['nom']} ? Leurs positions pour la présidentielle 2027 comparées sur tous les thèmes : {com} points communs, {opp} oppositions, avec les sources."
    body = f"<span class=\"eyebrow\">Duel · Présidentielle 2027</span><h1>{E(a['nom'])} et {E(b['nom'])} : ce qui les rapproche, ce qui les oppose</h1><p>{E(desc)}</p>"
    rel = f"duels/{slug_last(a)}-et-{slug_last(b)}/"
    og = f"og/duel-{slug_last(a)}-et-{slug_last(b)}.png"
    urls.append(write(rel, title=f"{A} ou {B} ? Leurs positions comparées · Présidentielle 2027", desc=desc, route=f"duel/{a['id']}/{b['id']}", body=body, og=og))
    og_jobs.append({"file": og, "eyebrow": "Duel · Présidentielle 2027", "title": f"{a['nom']} et {b['nom']}", "sub": f"{com} points communs · {opp} oppositions"})

# --- Plan du site (à déclarer dans Google Search Console : robots.txt n'est pas possible sous un sous-dossier)
sm = "\n".join(f"  <url><loc>{E(u)}</loc></url>" for u in urls)
open(os.path.join(out, "sitemap.xml"), "w", encoding="utf-8").write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{sm}\n</urlset>\n')
json.dump(og_jobs, open(os.path.join(os.path.dirname(resume), "og-jobs.json"), "w", encoding="utf-8"), ensure_ascii=False)
print(f"{len(urls) - 1} pages, sitemap.xml")
