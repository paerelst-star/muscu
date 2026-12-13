// Envoie les notifications de l'heure (fuseau Europe/Paris).
// Lancé toutes les 10 minutes par GitHub Actions. Une notif part si son heure tombe dans les 10 dernières minutes.
import webpush from "web-push";
import fs from "fs";

const SEANCES = {
  1: ["Pecs + triceps", "développé couché barre 4 * 6-8"],
  2: ["Dos + biceps", "tirage machine dos 4 * 8-10"],
  3: ["Jambes + abdos", "goblet squat 4 * 8-12"],
  4: ["Pecs B + épaules", "développé couché haltères 4 * 8-10"],
  5: ["Dos B + abdos", "tirage machine prise serrée 4 * 8-10"],
  6: ["Bras + abdos", "curl haltères 4 * 8-12"],
};
const MOTIV = ["Une série après l'autre.", "Le corps suit la régularité, pas la motivation.", "Note tes charges, bats ton toi d'hier.", "30 minutes qui comptent.", "Personne ne regrette une séance faite.", "Pas parfait, juste fait."];

// [heure, titre, texte, page à ouvrir, jours (0 = dimanche) ou null = tous les jours]
const R = [
  ["07:45", "💧 réveil", "Un grand verre d'eau, 500 ml, avant le café.", "./?v=eau", null],
  ["10:30", "💧 eau", "250 ml pendant les cours. Ta gourde est sur la table ?", "./?v=eau", null],
  ["12:30", "💧 déjeuner", "500 ml avec ton repas.", "./?v=eau", null],
  ["15:30", "💧 eau", "250 ml. C'est le creux où on oublie de boire.", "./?v=eau", null],
  ["17:30", "💧 avant la séance", "250 ml maintenant, une heure avant l'entraînement.", "./?v=eau", [1, 2, 3, 4, 5, 6]],
  ["18:45", "SEANCE", "", "./", [1, 2, 3, 4, 5, 6]],
  ["20:30", "💧 dîner", "250 ml avec le dîner, puis on lève le pied pour bien dormir.", "./?v=eau", null],
];

const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const parts = Object.fromEntries(fmt.formatToParts(new Date()).map(p => [p.type, p.value]));
const days = { "dim.": 0, "lun.": 1, "mar.": 2, "mer.": 3, "jeu.": 4, "ven.": 5, "sam.": 6 };
const wd = days[parts.weekday];
const now = +parts.hour * 60 + +parts.minute;
const WINDOW = +(process.env.WINDOW || 10);
const force = process.env.FORCE; // "test" pour envoyer une notif de test

const due = force === "test"
  ? [["", "séance.", "Test : les notifications marchent 💪", "./", null]]
  : R.filter(([h, , , , d]) => { const [a, b] = h.split(":").map(Number); const t = a * 60 + b; return (!d || d.includes(wd)) && now >= t && now < t + WINDOW; });

if (!due.length) { console.log("rien à envoyer", parts.weekday, parts.hour + ":" + parts.minute); process.exit(0); }

webpush.setVapidDetails("mailto:seance@example.com", process.env.VAPID_PUBLIC, process.env.VAPID_PRIVATE);
const subs = JSON.parse(fs.readFileSync(new URL("../subs.json", import.meta.url)));
for (const [, title, body, url] of due) {
  let t = title, b = body, tag = title;
  if (title === "SEANCE") {
    const s = SEANCES[wd];
    t = "💪 " + s[0].toLowerCase() + " ce soir";
    b = "On commence par " + s[1] + ". Bois 500 ml pendant la séance. " + MOTIV[new Date().getDate() % MOTIV.length];
    tag = "seance";
  }
  for (const sub of subs) {
    try { await webpush.sendNotification(sub, JSON.stringify({ title: t, body: b, url, tag })); console.log("envoyé :", t); }
    catch (e) { console.log("échec", e.statusCode, e.body); }
  }
}
