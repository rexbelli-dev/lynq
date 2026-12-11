/* js/storage.js
   Saving photos and saving the profile.
   (Part of LYNQ 2027. See README.md, 'Where to change what'.) */
/* ---------- photos live in Supabase Storage (bucket: profile-photos) ---------- */
const PB=SUPABASE_URL+'/storage/v1/object/public/profile-photos/';
let lastPaths=new Set();
function pathsOf(st){
  const out=new Set(),add=u=>{if(typeof u==='string'&&u.startsWith(PB))out.add(decodeURIComponent(u.slice(PB.length)))};
  add(st.avatar);add(st.cover);add(st.qrImage);(st.photos||[]).forEach(add);((st.biz&&st.biz.items)||[]).forEach(it=>add(it.photo));
  return out;
}
/* ---------- small helpers: wait, time limit, retry (so one weak-signal moment never loses a save) ---------- */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const withTimeout=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(Object.assign(new Error('timeout'),{timeout:true})),ms))]);
const isNetErr=e=>!!e&&(e.timeout||e.name==='TypeError'||e.status===0||e.status===408||e.status===429||e.status>=500||/network|fetch|failed|timeout|load failed|offline|abort/i.test(e.message||''));
const isAuthErr=e=>!!e&&(e.status===401||e.status===403||e.code==='PGRST301'||/jwt|token|expired|not authenticated/i.test(e.message||''));
async function retry(fn,tries=3,base=700){
  let last;
  for(let i=0;i<tries;i++){
    try{return await fn(i)}
    catch(e){last=e;if(e&&e.fatal)throw e;if(i<tries-1)await sleep(base*Math.pow(2,i))}
  }
  throw last;
}
async function freshSession(){
  let{data:{session}}=await supabaseClient.auth.getSession();
  if(!session||(session.expires_at&&session.expires_at*1000<Date.now()+45000)){
    try{const r=await supabaseClient.auth.refreshSession();if(r.data&&r.data.session)session=r.data.session}catch(_e){}
  }
  return session;
}
/* ---------- photos ---------- */
async function uploadImg(dataUrl,kind){
  const blob=await (await fetch(dataUrl)).blob();
  const ext=blob.type==='image/webp'?'webp':blob.type==='image/png'?'png':'jpg';
  const path=`${curSession.user.id}/${kind}-${Date.now()}-${Math.random().toString(36).slice(2,7)}.${ext}`;
  try{
    await retry(async i=>{
      const{error}=await withTimeout(supabaseClient.storage.from('profile-photos').upload(path,blob,{contentType:blob.type,cacheControl:'31536000',upsert:true}),30000);
      if(error){const e=Object.assign(new Error(error.message),{status:+error.statusCode||error.status});if(isAuthErr(e)&&i<2){try{await supabaseClient.auth.refreshSession()}catch(_e){}}else if(!isNetErr(e))e.fatal=true;throw e}
    },3,800);
    return supabaseClient.storage.from('profile-photos').getPublicUrl(path).data.publicUrl;
  }catch(e){
    console.warn('LYNQ upload:',e&&e.message);
    if(dataUrl.length<150000&&!isNetErr(e))return dataUrl;     // storage is not set up: a small photo may stay inline
    throw Object.assign(new Error('photo'),{photo:true});      // never save a huge inline photo: it makes the save fail
  }
}
async function uploadPending(){
  const up=async(v,k)=>(typeof v==='string'&&v.startsWith('data:'))?await uploadImg(v,k):v;
  state.avatar=await up(state.avatar,'avatar');state.cover=await up(state.cover,'cover');state.qrImage=await up(state.qrImage,'qr');
  state.photos=await Promise.all(Array.from(state.photos||[],v=>up(v,'gallery')));
  const b=BZ();b.items=await Promise.all(b.items.map(async it=>({...it,photo:await up(it.photo,'item')})));
}
async function purgeMyPhotos(){
  const uid=curSession.user.id;
  for(const b of ['profile-photos','support-files']){
    try{
      const bk=supabaseClient.storage.from(b),{data}=await bk.list(uid,{limit:1000});
      if(data&&data.length)await bk.remove(data.map(f=>uid+'/'+f.name));
    }catch(_e){}
  }
}

/* ---------- persistence ---------- */
/* Every save keeps a copy of your edits on this phone until the server confirms it. If the signal drops,
   the save is retried by itself (when you are back online and every few seconds) and nothing is lost. */
let _saving=Promise.resolve();
const persist=()=>(_saving=_saving.then(_persist,_persist));      // one save at a time
const draftKey=()=>'lynq_draft_'+(curSession&&curSession.user?curSession.user.id:'x');
const saveMsg=e=>e&&e.photo?'A photo did not upload. Check your signal, then tap Save & publish again. Your edits are kept.'
  :isNetErr(e)?'Weak signal. Your edits are kept on this phone and will save by themselves when the signal is back. You can also tap Save & publish again.'
  :isAuthErr(e)?'Your sign-in needs a refresh. Please sign in again, then tap Save & publish. Your edits are kept.'
  :'LYNQ could not reach the server just now. Your edits are kept on this phone and will save by themselves. You can also tap Save & publish again.';
async function _persist(){
  if(!isOwner){persist.err='';return false}
  try{localStorage.setItem(draftKey(),JSON.stringify({ts:Date.now(),state}))}catch(_e){}      // safety copy
  try{
    const session=await freshSession();
    if(!session){persist.err=saveMsg({status:401});return false}
    await uploadPending();
    const row={user_id:session.user.id,bio:JSON.stringify(state),card_title:state.name,updated_at:new Date().toISOString()};
    await retry(async i=>{
      try{
        const r=await withTimeout(supabaseClient.from('profiles').upsert(row),25000);
        if(r.error)throw Object.assign(new Error(r.error.message),{status:r.status,code:r.error.code});
      }catch(e){
        if(isAuthErr(e)&&i<2){try{await supabaseClient.auth.refreshSession()}catch(_e){}}
        else if(!isNetErr(e))e.fatal=true;
        throw e;
      }
    },3,900);
  }catch(e){
    console.warn('LYNQ save:',e&&e.message);
    const hard=!!(e&&e.fatal&&!isAuthErr(e)&&!e.photo);          // the server refused the content itself: retrying cannot help
    persist.err=hard?'LYNQ could not accept this change'+(e.message?' ('+String(e.message).replace(/\s+/g,' ').slice(0,80)+')':'')+'. Your edits are kept. Please check your links and photos and tap Save & publish again, or message LYNQ support.':saveMsg(e);
    persist.pending=!hard;if(!hard)scheduleRetry();return false;
  }
  try{localStorage.removeItem(draftKey())}catch(_e){}
  persist.pending=false;persist.err='';persist.tries=0;
  const now=pathsOf(state),gone=[...lastPaths].filter(x=>!now.has(x));
  if(gone.length)supabaseClient.storage.from('profile-photos').remove(gone).then(()=>{},()=>{});   // old photos that are no longer used
  lastPaths=now;
  return true;
}
function scheduleRetry(){
  if(persist.timer||(persist.tries||0)>=6)return;
  persist.tries=(persist.tries||0)+1;
  persist.timer=setTimeout(async()=>{
    persist.timer=null;if(!persist.pending||!isOwner)return;
    if(navigator.onLine===false){scheduleRetry();return}
    if(await persist()&&typeof lynqToast==='function'){const s=document.getElementById('statusEl');if(s)s.textContent='';lynqToast('Saved. Your changes are now live.')}
  },Math.min(30000,4000*persist.tries));
}
addEventListener('online',()=>{if(persist.pending&&isOwner){persist.tries=0;clearTimeout(persist.timer);persist.timer=null;scheduleRetry()}});
/* edits that never reached the server (closed tab, dead signal) come back and save themselves */
function restoreDraft(){
  try{
    const d=JSON.parse(localStorage.getItem(draftKey())||'null');
    if(!d||!d.state||typeof d.state!=='object'||Date.now()-d.ts>14*864e5)return;
    state={...DEFAULT_STATE,...d.state};persist.pending=true;persist.tries=0;scheduleRetry();
    if(typeof lynqToast==='function')setTimeout(()=>lynqToast('Your last edits are being saved.'),900);
  }catch(_e){}
}
