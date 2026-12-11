/* LYNQ service worker: makes the page open instantly, and keeps it opening on weak signal.
   How it works: the files of one release are saved together (version V). The page opens from that saved copy at once,
   and a fresh copy is fetched quietly in the background for next time. Public photos, fonts and libraries: saved copy first.
   Raise V on every release: that is what makes everyone switch to the new files together. */
const V='lynq-v55';
const SHELL=['./','vendor/supabase.js','vendor/qrcode.js','js/vendor-fallback.js','css/tokens.css','css/base.css','css/profile.css','css/components.css','css/flow.css','css/editor.css','css/overlays.css','css/features.css','css/themes.css','css/perf.css','js/theme-core.js','js/icons.js','js/config.js','js/storage.js','js/media.js','js/render.js','js/legal-i18n.js','js/dialogs-account.js','js/features.js','js/tour-menu.js','js/flow.js','js/plan.js','js/modes.js','js/card-binding.js','js/boot.js','admin.html','admin.webmanifest','css/admin.css','css/admin-theme.css','js/admin-core.js','js/admin-dash.js','js/admin-cards.js','js/admin-reports.js','js/admin-money.js','js/admin-team.js','js/admin-boot.js','assets/admin-icon-192.png','assets/lynq-wordmark.webp'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(SHELL.map(u=>fetch(new Request(u,{cache:'reload'})).then(r=>r.ok?c.put(u,r):null).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
const save=(r,res)=>{if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp)).catch(()=>{})}return res};
/* saved copy now, fresh copy for next time */
const swr=(e,key)=>caches.match(key).then(hit=>{
  const net=fetch(e.request).then(res=>save(key,res)).catch(()=>null);
  if(hit){e.waitUntil(net);return hit}
  return net.then(res=>res||Response.error());
});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  const photo=u.hostname.endsWith('supabase.co')&&u.pathname.startsWith('/storage/v1/object/public/');
  if(r.method!=='GET'||(u.hostname.endsWith('supabase.co')&&!photo))return;   // never cache data or sign-in; public photos are fine
  if(r.mode==='navigate'){   // the page itself: opens from the saved copy at once (same file, any ?card=), refreshed in the background
    const key=u.origin+u.pathname;
    e.respondWith(caches.match(key).then(h=>h||caches.match('./',{ignoreSearch:true})).then(hit=>{
      const net=fetch(r).then(res=>save(key,res)).catch(()=>null);
      if(hit){e.waitUntil(net);return hit}
      return net.then(res=>res||Response.error());
    }));return;
  }
  if(u.origin===location.origin&&/\.(html|css|js)$/.test(u.pathname)){e.respondWith(swr(e,r));return}   // our own code
  if(photo||u.origin===location.origin||['cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)){   // images, fonts, libraries: saved copy first
    e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>save(r,res)).catch(()=>hit)));
  }
});
