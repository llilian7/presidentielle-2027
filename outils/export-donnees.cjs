/* Extrait les données du comparateur (après toutes les corrections appliquées par le script de la page)
   et les écrit en JSON et en CSV. Usage : node export-donnees.cjs <page.html> <dossier de sortie> */
const fs = require("fs"), path = require("path");
const [src, out] = process.argv.slice(2);
const html = fs.readFileSync(src, "utf8");
const js = html.slice(html.lastIndexOf("<script>") + 8, html.lastIndexOf("</script>"));
/* Le navigateur est remplacé par un objet factice qui accepte tout */
const dummy = new Proxy(function(){}, {get: (t, k) => k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : dummy, apply: () => dummy, construct: () => dummy});
const names = ["document", "window", "location", "localStorage", "sessionStorage", "history", "navigator", "addEventListener", "matchMedia", "MutationObserver", "NodeFilter", "innerWidth", "innerHeight", "scrollTo"];
const run = new Function(...names, js + "\nreturn {UPDATED, CANDIDATS, THEMES, QUESTIONS, POSITIONS, NOTES, FAISABILITE, REPERES, AXES, QCM, QCM1, QCM_AP, PARCOURS, COURT, noteSur10, noteMot, isOld, noPos};");
const D = run(...names.map(() => dummy));

const SITE = "https://llilian7.github.io/presidentielle-2027/";
const themes = D.THEMES.map(t => ({id: t.id, nom: t.nom, questions: t.sa.map((sa, k) => ({index: k, sujet: sa, court: D.COURT[t.id]?.[k] || null, question: D.QUESTIONS[t.id]?.[k] || sa, url: `${SITE}#theme-${t.id}-${k}`}))}));
const statut = (p) => !p || D.noPos(p) ? "sans_reponse" : D.isOld(p) ? "ancienne" : "2027";
const reponses = [];
for (const c of D.CANDIDATS) for (const t of D.THEMES) t.sa.forEach((sa, k) => {
  const p = D.POSITIONS[c.id]?.[t.id]?.[k]; if (!p) return;
  const n = D.NOTES[c.id]?.[t.id]?.[k];
  reponses.push({candidat: c.id, theme: t.id, question: k, statut: statut(p), reponse: p.reponse || null, resume: p.texte || null,
    chiffres: p.chiffres || [], citation: p.citation || null, source: p.source || null, date: p.date || null,
    faisabilite: n ? {note_sur_10: D.noteSur10(n), mot: D.noteMot(n), technique: n.technique ?? null, droit: n.droit ?? null, financement: n.financement ?? null, precision: n.precision ?? null, portee: n.portee || null, statut: n.statut || null, explication: n.bref || null} : null,
    mesures: (p.mesures || []).map(m => ({titre: m.titre, explication: m.explication || null, pourquoi: m.pourquoi || null, note_sur_10: m.note ? D.noteSur10(m.note) : null, mot: m.note ? D.noteMot(m.note) : null})),
    verifications: (D.FAISABILITE[c.id]?.[t.id]?.[k] || []).map(f => ({texte: f.texte, source: f.source || null})),
    url: `${SITE}#theme-${t.id}-${k}-${c.id}`});
});
const points = [];
for (const [tid, qs] of Object.entries(D.AXES)) for (const [k, L] of Object.entries(qs)) L.forEach(ax => points.push({theme: tid, question: +k, proposition: ax.t,
  positions: Object.fromEntries(Object.entries(ax.p).map(([cid, x]) => [cid, {position: x.v === 1 ? "pour" : x.v === 0 ? "contre" : "nuance", precision: x.n || null, annee: x.an || null}]))}));
const data = {
  titre: "Comparateur Présidentielle 2027 : positions des candidats",
  site: SITE, mise_a_jour: D.UPDATED, licence: "Licence Ouverte / Open Licence 2.0 (Etalab)", licence_url: "https://www.etalab.gouv.fr/licence-ouverte-open-licence/",
  avertissement: "Les citations et documents cités restent la propriété de leurs auteurs. Chaque réponse renvoie à sa source. Une question sans réponse connue ne signifie pas que le candidat s'y oppose.",
  champs: {statut: "2027 : réponse pour 2027 ; ancienne : position d'avant 2026, non notée ; sans_reponse : pas de position connue",
    faisabilite: "Grille du site : technique et droit sur 3, financement et précision sur 2 ; note sur 10 ; null si non notée (trop vague, déjà décidée)"},
  candidats: D.CANDIDATS.map(c => ({id: c.id, nom: c.nom, ...(c.tri ? {tri: c.tri} : {}), parti: c.parti, statut: c.statut, url: `${SITE}#candidat-${c.id}`})),
  themes, reponses, points_de_comparaison: points,
  questionnaire: {
    methode: "Trois questionnaires. Rapide : affirmations, positions de 2 (d'accord) à -2 (pas d'accord). Complet et approfondi : chaque question propose des réponses rangées d'un bout à l'autre (indice 0 = première réponse). positions : indice de la réponse la plus proche des positions 2027 du candidat publiées sur le site (x.5 = entre deux réponses) ; candidat absent = pas de position connue. Approfondi : parcours thème par thème, chaque question précédée d'une fiche de faits sourcés.",
    questions: D.QCM.map(q => ({id: q.id, theme: q.t, question: q.k, intitule: q.q, repere: q.x || null, reponses: q.o.map(([libelle, explication]) => ({libelle, explication})), positions: q.p,
    })),
    approfondi: {themes: Object.entries(D.PARCOURS).map(([id, p]) => ({theme: id, presentation: p.chapo, chiffres: p.chiffres.map(([valeur, libelle, source, url]) => ({valeur, libelle, source, url})), qui_decide: {titre: p.tech[0], texte: p.tech[1], source: p.tech[2], url: p.tech[3]}})),
      questions: D.QCM_AP.map(q => ({id: q.id, theme: q.t, question: q.k, sujet: q.s, intitule: q.q, reponses: q.o.map(([libelle, explication]) => ({libelle, explication})), positions: q.p,
        fiche: {resume: q.f.bref, notions: q.f.notions.map(([notion, definition]) => ({notion, definition})), chiffres: q.f.chiffres.map(([valeur, libelle, source, url]) => ({valeur, libelle, source, url})),
          faits: q.f.faits.map(([texte, source, url]) => ({texte, source, url})), europe: q.f.europe.map(([texte, source, url]) => ({texte, source, url}))}}))},
    rapide: (D.QCM1 || []).map(q => ({id: q.id, theme: q.t, question: q.k, affirmation: q.q, positions: q.p}))
  }
};
fs.mkdirSync(out, {recursive: true});
fs.writeFileSync(path.join(out, "comparateur-presidentielle-2027.json"), JSON.stringify(data, null, 1));
const csvQ = (v) => v === null || v === undefined ? "" : /[",;\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
const cols = ["candidat", "nom", "parti", "theme", "question_index", "question", "statut", "reponse", "resume", "chiffres", "note_sur_10", "faisabilite", "source", "date", "url"];
const rows = reponses.map(r => { const c = D.CANDIDATS.find(x => x.id === r.candidat), t = themes.find(x => x.id === r.theme);
  return [r.candidat, c.nom, c.parti, t.nom, r.question, t.questions[r.question].question, r.statut, r.reponse, r.resume, r.chiffres.join(" | "), r.faisabilite?.note_sur_10, r.faisabilite?.mot, r.source, r.date, r.url].map(csvQ).join(","); });
fs.writeFileSync(path.join(out, "reponses.csv"), "﻿" + [cols.join(","), ...rows].join("\r\n") + "\r\n");
/* Résumé utile aux pages statiques : écrit à côté, hors du dossier publié */
if (process.argv[4]) fs.writeFileSync(process.argv[4], JSON.stringify({UPDATED: D.UPDATED, candidats: data.candidats, themes, reponses: reponses.map(r => ({candidat: r.candidat, theme: r.theme, question: r.question, statut: r.statut, reponse: r.reponse})), points}));
console.log(`${reponses.length} réponses, ${points.length} points de comparaison`);
