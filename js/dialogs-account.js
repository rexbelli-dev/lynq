/* js/dialogs-account.js
   Saved contacts, popup dialogs, delete profile, business mode, share-link name.
   (Part of LYNQ 2027. See README.md, 'Where to change what'.) */
/* ---------- saved LYNQ contacts ---------- */
/* A small note at the bottom of the screen (used by the Save button) */
function lynqToast(msg,bad){
  if(!document.getElementById('lqToastCss')){const st=document.createElement('style');st.id='lqToastCss';
    st.textContent='#lqToast{position:fixed;left:50%;bottom:96px;transform:translate(-50%,12px);z-index:99999;max-width:min(88vw,360px);padding:11px 16px;border-radius:14px;background:rgba(20,20,26,.94);color:#fff;font:600 13px/1.4 system-ui,sans-serif;text-align:center;opacity:0;pointer-events:none;transition:opacity .25s,transform .25s}#lqToast.on{opacity:1;transform:translate(-50%,0)}#lqToast.bad{background:#8f1d28}';
    document.head.appendChild(st)}
  let t=document.getElementById('lqToast');if(!t){t=document.createElement('div');t.id='lqToast';t.setAttribute('role','status');document.body.appendChild(t)}
  t.textContent=msg;t.classList.toggle('bad',!!bad);t.classList.add('on');clearTimeout(lynqToast.t);lynqToast.t=setTimeout(()=>t.classList.remove('on'),3800);
}
/* Returns 'ok', 'guest' (not signed in), 'skip' (your own card) or 'error' */
async function saveLynqContact(manual){
  if(isOwner||!currentCardUid)return'skip';
  if(!curSession){if(manual)lynqAlert('Sign in to keep LYNQ contacts.');return'guest'}
  const uid=curSession.user.id,nm=state.name||'';
  let err=null,res=await supabaseClient.rpc('save_lynq_contact',{p_uid:currentCardUid,p_name:nm});
  if(res.error){   /* the database helper is not installed yet: use the plain save */
    const u=await supabaseClient.from('saved_contacts').upsert({user_id:uid,card_uid:currentCardUid,name:nm});err=u.error}
  else if(res.data===false){if(manual)lynqAlert('This is your own card.');return'skip'}
  if(err){if(manual)lynqAlert('Could not save: '+err.message);return'error'}
  /* keep the offline copy of the list in step */
  const cur=lsGet('lynq_contacts_'+uid)||[];lsSet('lynq_contacts_'+uid,[{card_uid:currentCardUid,name:nm,created_at:new Date().toISOString()},...cur.filter(c=>c.card_uid!==currentCardUid)]);
  if(manual)lynqAlert('Saved to your LYNQ contacts.');
  return'ok';
}
/* Offline copy: signed-in account holders keep their LYNQ contacts (and each saved profile) on the phone */
const lsGet=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(_e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(_e){return false}};
async function syncContactsOffline(){
  if(!curSession||!navigator.onLine)return;
  const uid=curSession.user.id;if(Date.now()-(+localStorage.getItem('lynq_sync_'+uid)||0)<6*3600e3)return;
  const{data,error}=await supabaseClient.from('saved_contacts').select('card_uid,name,created_at').eq('user_id',uid).order('created_at',{ascending:false});
  if(error||!data)return;lsSet('lynq_contacts_'+uid,data);
  for(const c of data.slice(0,20)){
    try{const r=await supabaseClient.rpc('get_card',{p_uid:c.card_uid});if(r.data&&!r.error){lsSet('lynq_card_'+c.card_uid,r.data);
      try{const st=JSON.parse(r.data.bio||'{}');[st.avatar,st.cover].forEach(u=>{if(u&&/^https?:/.test(u))fetch(u,{mode:'no-cors'}).catch(()=>{})})}catch(_e){}}}catch(_e){}
  }
  localStorage.setItem('lynq_sync_'+uid,Date.now());
}
function lynqAfterAccount(cards){
  const uid=curSession.user.id;
  try{localStorage.setItem('lynq_last_user',uid)}catch(_e){}
  lsSet('lynq_mycards_'+uid,cards.map(x=>x.nfc_uid));
  if(typeof lynqManifest==='function')lynqManifest('home');   // installing from now on opens your own home, not one profile
  setTimeout(syncContactsOffline,12000);   // background job: never compete with the page that is opening
}
function contactRows(list){
  return list.map(c=>`<div class="note-item"><a href="${location.pathname}?card=${encodeURIComponent(c.card_uid)}" style="color:var(--text);font-weight:700;text-decoration:none">${esc(c.name||'LYNQ profile')}</a>${navigator.onLine?`<span class="del-note" onclick="removeSaved('${esc(c.card_uid)}')">Remove</span>`:''}</div>`).join('');
}
async function openContacts(){
  const uid=curSession?curSession.user.id:localStorage.getItem('lynq_last_user'),cached=uid?lsGet('lynq_contacts_'+uid):null;
  if(!curSession&&!cached){lynqAlert('Sign in to see your LYNQ contacts.');return}
  let data=null,error=null;
  if(curSession&&navigator.onLine){const r=await supabaseClient.from('saved_contacts').select('*').eq('user_id',curSession.user.id).order('created_at',{ascending:false});data=r.data;error=r.error;if(data)lsSet('lynq_contacts_'+uid,data)}
  const off=!data&&cached;if(off){data=cached;error=null}
  $('savedList').innerHTML=error||!data?'Could not load contacts.':(data.length?(off?'<div style="font-size:12px;margin-bottom:8px">Offline · showing your saved list</div>':'')+contactRows(data):'No saved contacts yet. Open a profile and choose &ldquo;Save this profile to LYNQ contacts&rdquo; from its menu.');
  $('contactsModal').classList.add('open');
}
async function removeSaved(uid){await supabaseClient.from('saved_contacts').delete().eq('card_uid',uid);openContacts()}

/* ---------- themed dialogs (replace the browser's alert/confirm/prompt) ---------- */
const TRI='<svg viewBox="0 0 24 24" stroke="#ff7a8a"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
function lynqDialog(o){return new Promise(res=>{
  const d=$('dlg'),inp=$('dlgInput'),ok=$('dlgOk'),cn=$('dlgCancel'),need=o.word||'';
  $('dlgTitle').textContent=o.title||'LYNQ';$('dlgText').textContent=o.text||'';
  $('dlgIc').className='dlg-ic'+(o.danger?' danger':'');$('dlgIc').innerHTML=o.danger?TRI:CHAIN;
  inp.classList.toggle('hidden',!need);inp.value='';inp.placeholder=need?`Type ${need} to confirm`:'';
  ok.textContent=o.ok||'OK';ok.className='gbtn '+(o.danger?'danger':'primary');ok.disabled=!!need;
  cn.classList.toggle('hidden',!o.cancel);cn.textContent=o.cancelText||'Cancel';
  const done=v=>{d.classList.remove('open');ok.onclick=cn.onclick=inp.oninput=inp.onkeydown=null;res(v)};
  inp.oninput=()=>{ok.disabled=inp.value.trim().toUpperCase()!==need.toUpperCase()};
  inp.onkeydown=e=>{if(e.key==='Enter'&&!ok.disabled)done(true)};
  ok.onclick=()=>done(true);cn.onclick=()=>done(false);
  d.classList.add('open');if(need)setTimeout(()=>inp.focus(),300);
})}
const lynqAlert=(text,title)=>lynqDialog({title:title||'LYNQ',text,ok:'OK'});
const lynqConfirm=o=>lynqDialog({...o,cancel:true});

/* ---------- delete profile / account ---------- */
async function deleteMyProfile(){
  if(!curSession)return;
  if(!await lynqConfirm({danger:true,title:'Delete your profile?',text:'Your photos, links and details will be erased. Your cards stay linked to your Google account.',word:'DELETE',ok:'Delete profile'}))return;
  await purgeMyPhotos();
  const{error}=await supabaseClient.from('profiles').delete().eq('user_id',curSession.user.id);
  if(error){await lynqAlert('Could not delete: '+error.message,'Something went wrong');return}
  await lynqAlert('Your profile was deleted.','Done');location.reload();
}
async function deleteMyAccount(){
  if(!curSession)return;
  if(!await lynqConfirm({danger:true,title:'Delete your account?',text:'This permanently removes your Google sign-in from LYNQ, your profile and saved contacts, and unlinks all your cards. This cannot be undone.',word:'DELETE',ok:'Delete account'}))return;
  await purgeMyPhotos();
  const{error}=await supabaseClient.rpc('delete_my_account');
  if(error){await lynqAlert('Could not delete: '+error.message,'Something went wrong');return}
  await supabaseClient.auth.signOut({scope:'local'});sessionStorage.clear();
  await lynqAlert('Your account was deleted.','Done');
  location.href=location.pathname+(currentCardUid?'?card='+encodeURIComponent(currentCardUid):'');
}

/* ---------- business mode ---------- */
const BZ=()=>state.biz=state.biz||{on:false,items:[],book:'',msg:''};
let bizPhoto='';
function bizHTML(){
  const b=BZ();if(!b.on)return '';
  const ph=gPhotos().slice(0,3);
  if(!(b.items.length||ph.length||b.book||b.msg))return '';
  const items=b.items.map(it=>`<div class="biz-i">${safeImg(it.photo)?`<img src="${esc(safeImg(it.photo))}" alt="">`:''}<div class="biz-x"><b>${esc(it.name)}</b>${it.desc?`<span>${esc(it.desc)}</span>`:''}</div>${it.price?`<div class="biz-p">${esc(it.price)}</div>`:''}</div>`).join('');
  const photos=ph.length?`<div class="biz-ph n${ph.length}">${ph.map((u,i)=>safeImg(u)?`<img src="${esc(safeImg(u))}" alt="" data-gi="${i}">`:'').join('')}</div>`:'';
  const btn=(u,l,k,c)=>u?`<a class="btn ${c}" href="${esc(safeUrl(u))}" target="_blank" rel="noopener" data-trk="${k}">${l}</a>`:'';
  return `<div class="biz">${items?`<div class="biz-t">Services &amp; products</div>${items}`:''}${photos}<div class="biz-b">${btn(b.book,esc(b.btn||'Book now'),'booking','')}${btn(b.msg,'Message us','message','secondary')}</div></div>`;
}

/* ---------- share link (username) ---------- */
const shareUrl=()=>curHandle?location.origin+location.pathname+'?u='+encodeURIComponent(curHandle):location.href;
function refreshHandleUI(){
  if(document.activeElement!==$('handleInput'))$('handleInput').value=curHandle||'';
  $('handleShow').textContent=curHandle?'Your link: '+shareUrl():'No username yet.';$('copyHandleBtn').hidden=!curHandle;
}
async function saveHandle(){
  const h=$('handleInput').value.trim().toLowerCase().replace(/^@/,'');
  const{data,error}=await supabaseClient.rpc('set_handle',{p_handle:h});
  const m={ok:'Saved!',invalid:'Use 3 to 20 letters, numbers or underscores.',reserved:'That name is reserved. Try another one.',taken:'That username is already taken.',no_profile:'Save your profile first (Save & publish), then set a username.',no_auth:'Please sign in first.'};
  if(data==='ok'){curHandle=h;refreshHandleUI()}
  await lynqAlert(m[data]||(error&&error.message)||'Something went wrong.',data==='ok'?'Done':'Username');
}

