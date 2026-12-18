// Envoie les notifications prévues (fuseau Europe/Paris). Lancé toutes les 5 minutes par GitHub Actions.
// Une notif part dès que son heure est passée (jusqu'à 30 min de retard), une seule fois par jour grâce à push/sent.json.
// Le texte final (combien d'eau il reste, séance déjà faite…) est calculé sur le téléphone, avec ses données.
import webpush from "web-push";
import fs from "fs";

const MOTIV = ["Une série après l'autre.", "Le corps suit la régularité, pas la motivation.", "Note tes charges, bats ton toi d'hier.", "30 minutes qui comptent.", "Personne ne regrette une séance faite.", "Pas parfait, juste fait."];
// [heure, type, libellé, quantité attendue cumulée (ml), jours (0 = dimanche) ou null = tous les jours]
const R = {
  lui: [
    ["07:45", "water", "réveil", 500, null],
    ["10:30", "water", "pendant les cours", 750, null],
    ["12:15", "water", "déjeuner", 1250, null],
    ["15:30", "water", "après-midi", 1500, null],
    ["17:30", "water", "fin d'après-midi", 1750, null],
    ["19:30", "water", "dîner", 2000, null],
    ["20:30", "seance", "", 0, [1, 2, 3, 4, 5, 6]],
    ["22:15", "water", "après la séance", 2500, null],
    ["22:40", "prot", "", 0, null],
    ["23:15", "dodo", "", 0, null],
    ["09:30", "poids", "", 0, [6]],
    ["19:00", "backup", "", 0, [0]],
  ],
  elle: [
    ["08:00", "water", "réveil", 500, null],
    ["08:30", "seance", "", 0, [1, 2, 3, 4, 5, 6]],
    ["10:00", "water", "après la séance", 1000, null],
    ["12:30", "water", "déjeuner", 1250, null],
    ["15:30", "water", "après-midi", 1500, null],
    ["18:00", "water", "avant le volley ou la gym", 1750, null],
    ["20:00", "water", "dîner", 2000, null],
    ["20:30", "prot", "", 0, null],
    ["23:00", "dodo", "", 0, null],
    ["08:05", "poids", "", 0, [1]],
    ["19:00", "backup", "", 0, [0]],
  ],
};
const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const p = Object.fromEntries(fmt.formatToParts(new Date()).map(x => [x.type, x.value]));
const wd = { "dim.": 0, "lun.": 1, "mar.": 2, "mer.": 3, "jeu.": 4, "ven.": 5, "sam.": 6 }[p.weekday];
const day = `${p.year}-${p.month}-${p.day}`, now = +p.hour * 60 + +p.minute;
const LATE = 30;
const sentFile = new URL("./sent.json", import.meta.url);
let sent = {}; try { sent = JSON.parse(fs.readFileSync(sentFile)); } catch (e) {}
for (const k of Object.keys(sent)) if (!k.startsWith(day)) delete sent[k];

// notifs ponctuelles (une seule fois)
const ONCE = [["2027-01-25", "08:00", "crea", "lui"]]; // [date, heure, type, profil]
const test = process.env.FORCE === "test";
webpush.setVapidDetails("mailto:seance@example.com", process.env.VAPID_PUBLIC, process.env.VAPID_PRIVATE);
const subs = JSON.parse(fs.readFileSync(new URL("../subs.json", import.meta.url))).map(x => x.sub ? x : { who: "lui", sub: x });
let n = 0;
for (const who of Object.keys(R)) {
  const due = test ? [["test", "test"]] : R[who].filter(([h, , , , d]) => { const [a, b] = h.split(":").map(Number), t = a * 60 + b; return (!d || d.includes(wd)) && now >= t && now < t + LATE && !sent[day + " " + who + " " + h]; });
  if (!test) for (const [d, h, k, w] of ONCE) { const [a, b] = h.split(":").map(Number), t = a * 60 + b; if ((w || "lui") === who && d === day && now >= t && now < t + 60 && !sent[day + " " + who + " " + h]) due.push([h, k]); }
  for (const [h, kind, label, exp] of due) {
    const msg = kind === "test" ? { title: "séance.", body: "Test : les notifications marchent 💪", url: "./" }
      : kind === "crea" ? { kind, tag: "crea", url: "./?v=repas", title: "💊 c'est le moment de la créatine", body: "Tes bases sont posées : commence la créatine monohydrate, 3 à 5 g par jour. Préviens Claude pour mettre l'ajustement des calories en pause 4 semaines." }
      : kind === "seance" ? { kind, tag: "seance", url: "./", motiv: MOTIV[new Date().getDate() % MOTIV.length], title: "💪 ta séance", body: "Ouvre l'appli pour voir ta séance." }
      : kind === "dodo" ? { kind, tag: "dodo", url: "./", title: "🌙 au lit dans 30 min", body: who === "elle" ? "Range le téléphone : 8 h de sommeil, c'est ce qui fait fondre le gras et récupérer tes muscles." : "Couché vers 23 h 45, debout 7 h 45 : 8 h de sommeil. C'est cette nuit que ton muscle grossit." }
      : kind === "prot" ? { kind, tag: "prot", url: "./?v=repas", title: "🥩 tes protéines", body: "Ouvre l'appli pour voir ce qu'il te manque." }
      : kind === "poids" ? { kind, tag: "poids", url: "./?v=repas", title: "⚖️ pesée de la semaine", body: "À jeun, après les toilettes, avant de boire. Note-le dans repas." }
      : kind === "backup" ? { kind, tag: "backup", url: "./?v=backup", title: "💾 sauvegarde du dimanche", body: "Touche ici puis « sauvegarder » : 10 secondes et tu ne perds jamais rien." }
      : { kind, label, exp, tag: "eau", url: "./?v=eau", title: "💧 " + label, body: "Pense à boire un verre d'eau." };
    for (const s of subs.filter(x => x.who === who)) {
      try { await webpush.sendNotification(s.sub, JSON.stringify(msg)); console.log("envoyé", who, h, kind); n++; }
      catch (e) { console.log("échec", who, e.statusCode, e.body); }
    }
    if (!test) sent[day + " " + who + " " + h] = 1;
  }
}
if (!n) console.log("rien à envoyer", day, p.hour + ":" + p.minute);
fs.writeFileSync(sentFile, JSON.stringify(sent));
