/* js/features.js
   My cards, analytics, notifications, QR, referral, business templates.
   (Part of LYNQ 2027. See README.md, 'Where to change what'.) */
/* ---------- my cards / analytics / install ---------- */
async function openMyCards(){
  if(!curSession)return;
  const[r,d]=await Promise.all([
    supabaseClient.from('nfc_cards').select('nfc_uid,tap_count,disabled').eq('user_id',curSession.user.id).order('created_at'),
    supabaseClient.rpc('my_card_designs')]);
  const data=r.data,DS=(d&&d.data)||{};
  /* the picture comes from the shop's own design list, so a new or archived design needs no file here */
  const imgUrl=p=>!p?'':(/^https?:/.test(p)?p:/^\//.test(p)?new URL(GET_LYNQ_URL).origin+p:ADMIN_BASE+'/storage/v1/object/public/shop-media/'+p.split('/').map(encodeURIComponent).join('/'));
  const thumb=u=>{const x=DS[u];if(!x||typeof x!=='object')return'';const nm=x.name||x.id,src=x.custom?'':imgUrl(x.image_path);
    return src?`<img class="cd-img" src="${esc(src)}" alt="${esc(nm)}" title="${esc(nm)}" width="60" height="38" loading="lazy" decoding="async">`
      :`<span class="cd-img cd-box" title="${esc(nm)}">${x.custom?'Custom':esc(nm)}</span>`};
  $('cardsList').innerHTML=r.error?'Could not load your cards.':(data&&data.length?data.map(c=>`<div class="note-item cd-item"><div class="cd-info"><b class="cd-code">${esc(c.nfc_uid)}</b><div style="font-size:12px;margin:3px 0 8px">${c.tap_count} taps · ${c.disabled?'<span style="color:#e5484d">Locked</span>':'Active'}</div></div>${thumb(c.nfc_uid)}<div class="cd-btns"><button class="btn secondary" style="padding:7px 12px;font-size:12px" onclick="toggleCard('${esc(c.nfc_uid)}',${!c.disabled})">${c.disabled?'Unlock card':'Lock card'}</button> <button class="btn secondary" style="padding:7px 12px;font-size:12px;color:#e5484d" onclick="releaseCard('${esc(c.nfc_uid)}')">Unclaim card</button></div></div>`).join(''):'No cards yet.');
  $('cardsModal').classList.add('open');
}
async function toggleCard(uid,dis){
  if(dis&&!await lynqConfirm({danger:true,title:'Lock this card?',text:'Anyone who taps it will see that it is locked until you unlock it again. Use this if the card is lost.',ok:'Lock card'}))return;
  const{data}=await supabaseClient.rpc('set_card_disabled',{p_uid:uid,p_disabled:dis});
  if(!data)await lynqAlert('Could not update the card.','Something went wrong');
  openMyCards();
}
async function releaseCard(uid){
  if(!await lynqConfirm({danger:true,title:'Unclaim this card?',text:'This card will be unlinked from your account. Its visitor notes, shared contacts and tap stats are erased, and anyone who taps it can claim it. Your profile stays on your account.',ok:'Unclaim card'}))return;
  const{data}=await supabaseClient.rpc('release_card',{p_uid:uid});
  if(!data){await lynqAlert('Could not unclaim the card.','Something went wrong');return}
  if(uid===currentCardUid){location.reload();return}
  openMyCards();
}
async function openStats(){
  const uid=isOwner?currentCardUid:myUid;if(!uid)return;
  const since=new Date(Date.now()-30*864e5).toISOString().slice(0,10);
  const[a,b]=await Promise.all([supabaseClient.from('card_stats').select('day,taps').eq('card_uid',uid).gte('day',since),supabaseClient.from('link_clicks').select('platform,clicks').eq('card_uid',uid).gte('day',since)]);
  const m={};(a.data||[]).forEach(r=>m[r.day]=r.taps);
  const days=[...Array(14)].map((_,i)=>new Date(Date.now()+8*36e5-(13-i)*864e5).toISOString().slice(0,10));
  const mx=Math.max(1,...days.map(d=>m[d]||0)),tot=(a.data||[]).reduce((t,r)=>t+r.taps,0);
  const bars=days.map(d=>`<div title="${d}: ${m[d]||0}" style="flex:1;display:flex;align-items:flex-end;height:90px"><div style="width:100%;border-radius:4px 4px 0 0;background:var(--accent);height:${Math.round((m[d]||0)/mx*80)+3}px"></div></div>`).join('');
  const agg={};(b.data||[]).forEach(r=>agg[r.platform]=(agg[r.platform]||0)+r.clicks);
  const top=Object.entries(agg).sort((x,y)=>y[1]-x[1]).slice(0,8);
  $('statsBody').innerHTML=`<div style="font-size:13px;color:var(--sub)">Taps, last 30 days</div><div style="font-size:30px;font-weight:800;color:var(--text)">${tot}</div><div style="display:flex;gap:3px;margin:8px 0 4px">${bars}</div><div style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--sub)"><span>${days[0].slice(5)}</span><span>${days[13].slice(5)}</span></div><div style="font-weight:700;color:var(--text);margin:14px 0 6px">Most clicked</div>${top.length?top.map(([k,v])=>`<div style="display:flex;justify-content:space-between;font-size:14px;padding:6px 0;border-bottom:1px solid rgba(127,127,127,.15)"><span style="color:var(--text)">${esc((ICONS[k]&&ICONS[k].label)||k)}</span><b style="color:var(--text)">${v}</b></div>`).join(''):'<div style="font-size:13px">No clicks yet.</div>'}<div class="note" style="margin-top:10px">Your own visits are not counted.</div>`;
  $('statsModal').classList.add('open');
}
let deferredPrompt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e});
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
addEventListener('appinstalled',()=>{deferredPrompt=null;try{buildMenu()}catch(_e){}});
async function installApp(){
  if(deferredPrompt){const p=deferredPrompt;deferredPrompt=null;p.prompt();try{await p.userChoice}catch(_e){}return}
  const ua=navigator.userAgent,ios=/iphone|ipad|ipod/i.test(ua),inApp=/FBAN|FBAV|Instagram|Messenger|Line\/|TikTok/i.test(ua);
  const text=inApp?'You opened LYNQ inside another app. Open this page in Chrome or Safari first, then choose Install LYNQ app again.'
    :ios?'Tap the Share button at the bottom of Safari, then choose Add to Home Screen.'
    :'Open your browser menu (the three dots) and choose Install app or Add to Home screen.';
  await lynqAlert(text,'Install LYNQ app');
}
function openSettings(){const o=$('setOv');o.classList.add('open');o.setAttribute('aria-hidden','false')}
function closeSettings(){const o=$('setOv');o.classList.remove('open');o.setAttribute('aria-hidden','true')}

/* ---------- notifications (bell) + reports to LYNQ ---------- */
let notifs=[],anns=[],notifLoaded=false,rpFile=null;
/* Announcements from the LYNQ team show under the bell too. Which ones this person has read or removed is remembered on the phone. */
const annKey=()=>'lynq_ann_'+(curSession?curSession.user.id:'x');
const annState=()=>{const o=lsGet(annKey())||{};return{seen:o.seen||[],hidden:o.hidden||[]}};
const annSave=o=>lsSet(annKey(),{seen:o.seen.slice(-200),hidden:o.hidden.slice(-200)});
const annPic=p=>p?adminClient.storage.from('announcements').getPublicUrl(p).data.publicUrl:'';
const unreadCount=()=>{const st=annState();return notifs.filter(x=>!x.read).length+anns.filter(a=>!st.seen.includes(a.id)).length};
function setDot(){const n=unreadCount();$('bellDot').textContent=n>9?'9+':n;$('bellDot').classList.toggle('hidden',!n)}
async function loadNotifs(){
  if(!curSession||!hasAccount)return;
  const[r1,r2]=await Promise.all([
    supabaseClient.from('notifications').select('*').eq('user_id',curSession.user.id).order('created_at',{ascending:false}).limit(30),
    adminClient.rpc('get_announcements').then(r=>r,()=>({data:null}))]);
  notifs=r1.data||[];
  const hid=annState().hidden;anns=(Array.isArray(r2&&r2.data)?r2.data:[]).filter(a=>!hid.includes(a.id));
  setDot();
}
function drawNotifs(){
  const st=annState();
  const items=notifs.map(n=>({k:'n',t:n.created_at,n})).concat(anns.map(a=>({k:'a',t:a.created_at,a}))).sort((x,y)=>new Date(y.t)-new Date(x.t));
  const link=a=>/^https?:\/\//i.test(a.link_url||'')?`<a class="ann-link" href="${esc(a.link_url)}" target="_blank" rel="noopener noreferrer">${esc(a.link_label||'Open')}</a>`:'';
  $('notifList').innerHTML=items.length?`<div style="text-align:right;margin-bottom:4px"><span class="del-note" style="position:static" onclick="clearNotifs()">Clear all</span></div>`+items.map(it=>{
    if(it.k==='a'){const a=it.a,fresh=!st.seen.includes(a.id);
      return`<div class="note-item ann" style="${fresh?'background:rgba(127,127,127,.1);border-radius:10px;padding:10px 8px':''}"><span class="del-note" onclick="hideAnn('${esc(a.id)}')" role="button" aria-label="Remove announcement">Delete</span><span class="ann-tag">Announcement</span><b style="color:var(--text);display:block;padding-right:56px">${esc(a.title)}</b>${a.image_path?`<img class="ann-img" src="${esc(annPic(a.image_path))}" alt="" loading="lazy">`:''}<div style="font-size:13px;margin-top:4px;white-space:pre-line">${esc(a.body||'')}</div>${link(a)}<div style="font-size:11px;color:var(--sub);margin-top:3px">${new Date(a.created_at).toLocaleString()}</div></div>`}
    const n=it.n;
    return`<div class="note-item" style="${n.read?'':'background:rgba(127,127,127,.1);border-radius:10px;padding:10px 8px'}">${n.locked?'':`<span class="del-note" onclick="delNotif('${esc(String(n.id))}')" role="button" aria-label="Delete notification">Delete</span>`}<b style="color:var(--text);display:block;${n.locked?'':'padding-right:56px'}">${esc(n.title)}</b><div style="font-size:13px;margin-top:2px">${esc(n.body||'')}</div><div style="font-size:11px;color:var(--sub);margin-top:3px">${new Date(n.created_at).toLocaleString()}</div></div>`}).join(''):'No notifications yet.';
  if(typeof planReqHtml==='function')$('notifList').insertAdjacentHTML('afterbegin',planReqHtml());
}
function hideAnn(id){const st=annState();if(!st.hidden.includes(id))st.hidden.push(id);annSave(st);anns=anns.filter(a=>a.id!==id);drawNotifs();setDot()}
async function delNotif(id){
  const{error}=await supabaseClient.rpc('delete_notification',{p_id:id});
  if(error)return;notifs=notifs.filter(n=>String(n.id)!==id);drawNotifs();setDot();
}
async function clearNotifs(){
  if(!confirm('Delete all notifications? Plan and payment messages stay.'))return;
  const{error}=await supabaseClient.rpc('delete_all_notifications');
  if(error)return;
  const st=annState();anns.forEach(a=>{if(!st.hidden.includes(a.id))st.hidden.push(a.id)});annSave(st);
  notifs=notifs.filter(n=>n.locked);anns=[];drawNotifs();setDot();
}
async function openNotifs(){
  await loadNotifs();
  if(typeof loadPlanReqs==='function')await loadPlanReqs();
  drawNotifs();
  $('notifModal').classList.add('open');
  const st=annState();anns.forEach(a=>{if(!st.seen.includes(a.id))st.seen.push(a.id)});annSave(st);
  if(notifs.some(n=>!n.read)){await supabaseClient.rpc('mark_notifications_read')}
  $('bellDot').classList.add('hidden');
}
async function openReport(){
  if(!curSession)return;
  const{data}=await supabaseClient.from('nfc_cards').select('nfc_uid').eq('user_id',curSession.user.id).order('created_at');
  $('rpCard').innerHTML='<option value="">No specific card</option>'+(data||[]).map(c=>`<option value="${esc(c.nfc_uid)}"${c.nfc_uid===currentCardUid?' selected':''}>${esc(c.nfc_uid)}</option>`).join('');
  $('rpMsg').value='';$('rpStatus').textContent='';$('rpImgTxt').textContent='Attach image';rpFile=null;
  $('notifModal').classList.remove('open');$('reportModal').classList.add('open');
}
async function sendReport(){
  const msg=$('rpMsg').value.trim(),st=$('rpStatus');
  if(!msg){st.textContent='Please describe the problem.';return}
  $('rpSend').disabled=true;st.textContent='Sending...';
  let path=null;
  if(rpFile){
    try{
      const blob=await (await fetch(rpFile)).blob();
      path=`${curSession.user.id}/${Date.now()}.jpg`;
      const{error}=await supabaseClient.storage.from('support-files').upload(path,blob,{contentType:'image/jpeg'});
      if(error){console.warn('LYNQ report image:',error.message);path=null}
    }catch(_e){path=null}
  }
  const{data,error}=await supabaseClient.rpc('create_ticket',{p_card_uid:$('rpCard').value||null,p_category:$('rpCat').value,p_message:msg,p_image_path:path});
  $('rpSend').disabled=false;
  if(error||!data){st.textContent="Could not send. You may have reached today's limit. Please wait for our reply.";return}
  $('reportModal').classList.remove('open');
  await lynqAlert('We received your report. You will see updates under the bell icon.','Report sent');
  loadNotifs();
}

/* ---------- QR code for a profile ---------- */
function qrDataUrl(text){
  const qr=qrcode(0,'M');qr.addData(text);qr.make();
  const n=qr.getModuleCount(),m=8,q=4,sz=(n+2*q)*m,c=document.createElement('canvas');c.width=c.height=sz;
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,sz,sz);x.fillStyle='#111';
  for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(qr.isDark(r,k))x.fillRect((k+q)*m,(r+q)*m,m,m);
  return c.toDataURL('image/png');
}
async function openQr(){
  const u=shareUrl(),hasQr=typeof qrcode==='function';
  $('qrpName').textContent=state.name||'';$('qrpUrl').textContent=u;   // the link is shown, not copyable: Share is the way to pass it on
  const img=$('qrpImg'),dl=$('qrpDl');
  if(hasQr){const d=qrDataUrl(u);img.src=d;img.style.display='';dl.href=d;dl.download=((state.name||'lynq').replace(/\s+/g,'_'))+'_qr.png';dl.style.display='block'}
  else{img.style.display='none';dl.style.display='none'}   // offline the first time: the link still shows
  /* Share always shows. Phones open their share list; where that is not available the link is copied instead. */
  $('qrpShare').onclick=async()=>{
    const d={title:state.name?`${state.name}'s LYNQ Profile`:'LYNQ Profile',text:`Check out ${state.name||'this'} digital portfolio card!`,url:u};
    if(navigator.share){try{await navigator.share(d)}catch(_e){}return}
    try{await navigator.clipboard.writeText(u);lynqToast('Link copied')}
    catch(_e){const t=document.createElement('textarea');t.value=u;t.style.cssText='position:fixed;opacity:0';document.body.appendChild(t);t.select();let ok=false;try{ok=document.execCommand('copy')}catch(_e2){}t.remove();lynqToast(ok?'Link copied':'Could not copy the link',!ok)}
  };
  $('qrpModal').classList.add('open');
}

/* ---------- referral code ---------- */
async function showReferral(){
  const{data}=await supabaseClient.from('profiles').select('ref_code').eq('user_id',curSession.user.id).maybeSingle();
  const code=data&&data.ref_code;
  if(!code){await lynqAlert('Save your profile first (Save & publish) and your referral code will appear here.','Referral code');return}
  const link=GET_LYNQ_URL+(GET_LYNQ_URL.includes('?')?'&':'?')+'ref='+encodeURIComponent(code);
  const copy=await lynqDialog({title:'Your referral code',text:`Your code: ${code}\n\nShare it with friends. When they enter it as they order a LYNQ card, they get PHP 10 off and the order is linked to you.\n\nYour link: ${link}`,ok:'Copy code',cancel:true,cancelText:'Close'});
  if(copy){try{await navigator.clipboard.writeText(code);await lynqAlert('Code copied: '+code,'Copied')}catch(_e){await lynqAlert('Could not copy automatically. Please select and copy the code: '+code,'Copy code')}}
}

/* ---------- business starter templates ---------- */
const BTPL={
 salon:{label:'Available for bookings',btn:'Book now',items:[['Haircut','₱150'],['Hair color','₱800'],['Manicure','₱250'],['Hair rebond','₱1,500']]},
 food:{label:'Open for orders',btn:'Order now',items:[['House special meal','₱180'],['Iced coffee','₱90'],['Dessert of the day','₱120']]},
 free:{label:'Open to work',btn:'Learn more',items:[['Logo design','₱1,500'],['Social media post','₱300'],['Basic website','₱5,000']]},
 shop:{label:'Open for orders',btn:'Shop now',items:[['Product 1','₱299'],['Product 2','₱499'],['Bundle deal','₱699']]}
};
async function applyBizTpl(k){
  const t=BTPL[k],b=BZ();
  if(b.items.length&&!await lynqConfirm({title:'Replace your items?',text:'This replaces your current items with example ones that you can edit.',ok:'Replace'}))return;
  b.on=true;b.label=t.label;b.btn=t.btn;
  b.items=t.items.map(([n,pr])=>({name:n,price:pr,desc:'Example - edit me',photo:''}));
  render();
  await lynqAlert('Example items were added. Edit the names and prices to match what you offer.','Template applied');
}

