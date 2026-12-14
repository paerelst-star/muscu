const V="seance-v15";
const FILES=["./","index.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/apple-touch-icon.png","icons/badge-96.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!=="seance-state").map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
// réseau d'abord (pour avoir les mises à jour), cache si hors ligne
self.addEventListener("fetch",e=>{if(e.request.method!=="GET"||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match("index.html"))))});
const dk=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const L=ml=>String(Number((ml/1000).toFixed(2))).replace(".",",")+" l";
async function state(){try{const c=await caches.open("seance-state");const r=await c.match("state.json");return r?await r.json():null}catch(e){return null}}
async function build(d){
  const st=await state(),today=dk(new Date()),wd=(new Date().getDay()+6)%7;
  if(d.kind==="water"){
    const goal=(st&&st.goal)||2500,exp=d.exp||0,ml=st&&st.w?st.w[today]||0:null;
    if(ml===null)return{title:d.title,body:d.body};
    if(ml>=goal)return{title:"💧 objectif atteint",body:"Tu en es à "+L(ml)+" aujourd'hui. Parfait, tu peux souffler."};
    const late=exp-ml,rest=goal-ml;
    if(late<=0)return{title:"💧 "+d.label,body:"Tu en es à "+L(ml)+", tu es dans les temps. Il te reste "+L(rest)+" pour la journée."};
    const now=Math.min(500,Math.max(150,Math.ceil(late/50)*50));
    return{title:"💧 bois "+now+" ml",body:"Tu en es à "+L(ml)+" : il te manque "+L(late)+" pour être dans les temps, "+L(rest)+" sur la journée."};
  }
  if(d.kind==="seance"){
    const p=st&&st.pr?st.pr[wd]:null;
    if(st&&st.f&&st.f[today])return{title:"💪 séance déjà validée",body:"Bien joué. Mange bien et dors 8 h, c'est là que tu progresses."};
    if(p&&!p.first)return{title:"😴 jour off",body:"Pas de séance prévue aujourd'hui. Profite."};
    if(p)return{title:"💪 "+p.t.toLowerCase()+(st&&st.who==="elle"?" ce matin":" ce soir"),body:"On commence par "+p.first.toLowerCase()+". Bois 500 ml pendant la séance. "+(d.motiv||"")};
  }
  if(d.kind==="prot"){
    if(!st||st.fd!==today||!st.fp)return{title:"🥩 tes protéines",body:"Rien de noté aujourd'hui. Prends ton dîner en photo dans l'appli pour savoir où tu en es."};
    const left=Math.round((st.pg||0)-st.fp);
    if(left<=10)return{title:"🥩 protéines : objectif atteint",body:Math.round(st.fp)+" g aujourd'hui. Parfait pour construire du muscle."};
    const sn=left>35?"un fromage blanc (200 g) + 3 œufs, ou 150 g de poulet":left>20?"un fromage blanc (200 g) ou un skyr":"un verre de lait ou un yaourt grec";
    return{title:"🥩 il te manque "+left+" g de protéines",body:"Tu en es à "+Math.round(st.fp)+" g sur "+st.pg+". Avant de dormir : "+sn+"."};
  }
  if(d.kind==="backup"&&st&&st.bk&&(Date.now()-st.bk)<5*864e5)return{title:"💾 sauvegarde à jour",body:"Ta dernière sauvegarde date de moins de 5 jours. Rien à faire."};
  return{title:d.title||"séance.",body:d.body||""};
}
self.addEventListener("push",e=>{let d={};try{d=e.data.json()}catch(_){d={title:"séance.",body:e.data?e.data.text():""}}
  e.waitUntil(build(d).then(m=>self.registration.showNotification(m.title,{body:m.body,icon:"icons/icon-192.png",badge:"icons/badge-96.png",tag:d.tag||undefined,data:{url:d.url||"./"}})))});
self.addEventListener("notificationclick",e=>{e.notification.close();const url=new URL(e.notification.data&&e.notification.data.url||"./",self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(cs=>{for(const c of cs){if("focus" in c){c.navigate&&c.navigate(url);return c.focus()}}return clients.openWindow(url)}))});
