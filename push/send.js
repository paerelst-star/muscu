// Envoie les notifications prévues (fuseau Europe/Paris). Lancé toutes les 5 minutes par GitHub Actions.
// Une notif part dès que son heure est passée (jusqu'à 30 min de retard), une seule fois par jour grâce à push/sent.json.
// Le texte final (combien d'eau il reste, séance déjà faite…) est calculé sur le téléphone, avec ses données.
import webpush from "web-push";
import fs from "fs";

const MOTIV = ["Une série après l'autre.", "Le corps suit la régularité, pas la motivation.", "Note tes charges, bats ton toi d'hier.", "30 minutes qui comptent.", "Personne ne regrette une séance faite.", "Pas parfait, juste fait."];
// [heure, type, libellé, quantité attendue cumulée (ml), jours (0 = dimanche) ou null = tous les jours]
const R = [
  ["07:45", "water", "réveil", 500, null],
  ["10:30", "water", "pendant les cours", 750, null],
  ["12:30", "water", "déjeuner", 1250, null],
  ["15:30", "water", "après-midi", 1500, null],
  ["17:30", "water", "avant la séance", 1750, [1, 2, 3, 4, 5, 6]],
  ["18:45", "seance", "", 0, [1, 2, 3, 4, 5, 6]],
  ["20:30", "water", "dîner", 2500, null],
];
const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const p = Object.fromEntries(fmt.formatToParts(new Date()).map(x => [x.type, x.value]));
const wd = { "dim.": 0, "lun.": 1, "mar.": 2, "mer.": 3, "jeu.": 4, "ven.": 5, "sam.": 6 }[p.weekday];
const day = `${p.year}-${p.month}-${p.day}`, now = +p.hour * 60 + +p.minute;
const LATE = 30;
const sentFile = new URL("./sent.json", import.meta.url);
let sent = {}; try { sent = JSON.parse(fs.readFileSync(sentFile)); } catch (e) {}
for (const k of Object.keys(sent)) if (!k.startsWith(day)) delete sent[k];

// notifs ponctuelles (une seule fois)
const ONCE = [["2026-12-13", "21:20", "test"]];
const test = process.env.FORCE === "test";
const due = test ? [["test", "test"]] : R.filter(([h, , , , d]) => { const [a, b] = h.split(":").map(Number), t = a * 60 + b; return (!d || d.includes(wd)) && now >= t && now < t + LATE && !sent[day + " " + h]; });
for (const [d, h, k] of ONCE) { const [a, b] = h.split(":").map(Number), t = a * 60 + b; if (!test && d === day && now >= t && now < t + 60 && !sent[day + " " + h]) due.push([h, k]); }
if (!due.length) { console.log("rien à envoyer", day, p.hour + ":" + p.minute); fs.writeFileSync(sentFile, JSON.stringify(sent)); process.exit(0); }

webpush.setVapidDetails("mailto:seance@example.com", process.env.VAPID_PUBLIC, process.env.VAPID_PRIVATE);
const subs = JSON.parse(fs.readFileSync(new URL("../subs.json", import.meta.url)));
for (const [h, kind, label, exp] of due) {
  const msg = kind === "test" ? { title: "séance.", body: "Test : les notifications marchent 💪", url: "./" }
    : kind === "seance" ? { kind, tag: "seance", url: "./", motiv: MOTIV[new Date().getDate() % MOTIV.length], title: "💪 séance ce soir", body: "Ouvre l'appli pour voir ta séance." }
    : { kind, label, exp, tag: "eau", url: "./?v=eau", title: "💧 " + label, body: "Pense à boire un verre d'eau." };
  for (const sub of subs) {
    try { await webpush.sendNotification(sub, JSON.stringify(msg)); console.log("envoyé", h, kind); }
    catch (e) { console.log("échec", e.statusCode, e.body); }
  }
  if (!test) sent[day + " " + h] = 1;
}
fs.writeFileSync(sentFile, JSON.stringify(sent));
