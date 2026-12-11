/* js/tour-menu.js
   First-time walkthrough, top-right menu, visitor share panel.
   (Part of LYNQ 2027. See README.md, 'Where to change what'.) */
/* ---------- first-time walkthrough of the editor ---------- */
const TOUR=[
 {t:'Welcome to your editor',x:'This quick tour shows where everything is. It takes about a minute.'},
 {s:0,t:'Photos',x:'Add your profile photo and cover here. Tap Remove if you change your mind.'},
 {s:1,t:'Appearance',x:'Pick a theme, or choose your own color. You can switch any time.'},
 {s:2,t:'About you',x:'Add your location, languages and skills. Tap your name or bio at the top of the page to edit them directly.'},
 {s:3,t:'Contact & payment',x:'Add your phone, email and your GCash or Maya QR so people can reach and pay you.'},
 {s:4,t:'Education & work',x:'Share where you studied and where you work. Education and Work experience sit right here.'},
 {s:6,t:'Add a link',x:'Add Instagram, Facebook, WhatsApp, your website and more. Tap the × on a link to remove it.'},
 {s:7,p:'biz',t:'Selling something?',x:'Turn on Business mode to list services or products with prices and photos, add a Book or Order button, and show a status badge.'},
 {s:8,t:'Your share link',x:'Choose a short username to share online. Your card still opens with its own serial number.'},
 {bar:1,t:'Save & publish',x:'Nothing goes live until you press this. Do it when you are finished.'},
 {t:'You are all set!',x:'Open the menu (top right) any time for My cards, Analytics and more. You can replay this tour from the menu under Tutorial.'}
];
let tourI=-1,tourRaf=0,tourEl=null,tourLast='',tourGlide=0;
function tourTarget(st){
  if(st.bar)return document.querySelector('.actionbar');
  if(st.s==null)return null;
  const sec=document.querySelectorAll('#editPanel > details.sec')[st.s];
  return sec?sec.querySelector('summary'):null;
}
/* the dark layer is four plain rectangles around the target, so moving the highlight never repaints a giant shadow */
function tourPlace(r){
  const spot=$('tourSpot'),W=innerWidth,H=innerHeight,set=(id,l,t,w,h)=>{const s=$(id).style;s.left=l+'px';s.top=t+'px';s.width=Math.max(0,w)+'px';s.height=Math.max(0,h)+'px'};
  if(!r){set('tdT',0,0,W,H);set('tdB',0,0,0,0);set('tdL',0,0,0,0);set('tdR',0,0,0,0);spot.className='none';tourLast='';return}
  const x=Math.max(0,Math.round(r.left-6)),y=Math.max(0,Math.round(r.top-6)),w=Math.round(r.width+12),h=Math.round(r.height+12),k=x+','+y+','+w+','+h;
  spot.className='';if(k===tourLast)return;tourLast=k;
  set('tdT',0,0,W,y);set('tdB',0,y+h,W,H-y-h);set('tdL',0,y,x,h);set('tdR',x+w,y,W-x-w,h);
  spot.style.left=x+'px';spot.style.top=y+'px';spot.style.width=w+'px';spot.style.height=h+'px';
}
function tourTrack(){
  tourRaf=0;if(tourI<0||!tourEl)return;
  const r=tourEl.getBoundingClientRect();tourPlace(r);
  const c=$('tourCard'),low=r.top+r.height/2>innerHeight*.5,cls=low?'top':'bottom';if(c.className!==cls)c.className=cls;
  tourRaf=requestAnimationFrame(tourTrack);
}
function showTour(i,dir){
  if(TOUR[i]&&TOUR[i].p&&!planOk(TOUR[i].p))return showTour(i+(dir||1),dir);
  tourI=i;const st=TOUR[i],el=tourTarget(st),card=$('tourCard'),tour=$('tour');
  cancelAnimationFrame(tourRaf);clearTimeout(tourGlide);tourEl=el;
  const tx=(TOURX[LANG]||[])[i];
  $('tcStep').textContent=`${T('step')} ${i+1} ${T('of')} ${TOUR.length}`;$('tcTitle').textContent=tx?tx[0]:st.t;$('tcText').textContent=tx?tx[1]:st.x;$('tcSkip').textContent=T('skip');$('tcBack').textContent=T('back');
  $('tcBack').classList.toggle('hidden',i===0);$('tcNext').textContent=i===TOUR.length-1?T('done'):T('next');
  tour.classList.add('glide');tourGlide=setTimeout(()=>tour.classList.remove('glide'),320);
  if(!el){tourPlace(null);card.className='mid';return}
  /* jump to the section first, then glide the highlight to it: no waiting for a slow scroll */
  el.scrollIntoView({block:'center',behavior:'instant'});
  const r=el.getBoundingClientRect();card.className=(r.top+r.height/2>innerHeight*.5)?'top':'bottom';
  tourLast='';tourPlace(r);tourRaf=requestAnimationFrame(tourTrack);
}
function startTour(){if(!editing)return;$('tour').classList.remove('hidden');showTour(0)}
function endTour(){
  cancelAnimationFrame(tourRaf);clearTimeout(tourGlide);tourEl=null;$('tour').classList.add('hidden');tourI=-1;
  state.tourDone=true;try{localStorage.setItem('lynq_tour','1')}catch(_e){}
  if(isOwner)persist();
}
const maybeTour=()=>{if(editing&&!state.tourDone&&!localStorage.getItem('lynq_tour'))setTimeout(startTour,450)};

/* ---------- menu + visitor "share your contact" ---------- */
/* where "Get your own LYNQ card" goes (keeps the owner's referral code if this profile has one) */
function getLynqHref(){return GET_LYNQ_URL+(curRef?(GET_LYNQ_URL.includes('?')?'&':'?')+'ref='+encodeURIComponent(curRef):'')}
function buildMenu(){
  const signed=!!curSession;
  $('mSignIn').classList.toggle('hidden',signed||!$('signInLink'));
  const acct=signed&&hasAccount;   // people without a LYNQ account do not see account-only items
  $('mSaveThis').classList.toggle('hidden',isOwner||!currentCardUid||!acct);
  $('mContacts').classList.toggle('hidden',!acct);
  $('mModes').classList.toggle('hidden',!isOwner);
  $('mSettings').classList.toggle('hidden',!(signed&&hasAccount));
  const go=signed&&hasAccount&&!!myUid&&!isOwner;
  $('mGoMine').classList.toggle('hidden',!go);$('goMineBtn').classList.toggle('hidden',!go);
  $('mTour').classList.toggle('hidden',!isOwner);
  $('mRef').classList.toggle('hidden',!(signed&&hasAccount));
  $('mCommunity').classList.toggle('hidden',!(signed&&hasAccount));
  {const g=!isOwner&&!(signed&&hasAccount)&&!!GET_LYNQ_URL,gm=$('mGet');gm.classList.toggle('hidden',!g);if(g)gm.href=getLynqHref()}
  $('bellBtn').classList.toggle('hidden',!(signed&&hasAccount));$('reportBtn').classList.toggle('hidden',!(signed&&hasAccount&&isOwner));
  if(signed&&hasAccount&&!notifLoaded){notifLoaded=true;loadNotifs()}
  $('mCards').classList.toggle('hidden',!(signed&&hasAccount));
  $('mStats').classList.toggle('hidden',!(signed&&hasAccount&&(isOwner||!!myUid)));
  {const inst=!standalone()&&acct;$('mInstall').classList.toggle('hidden',!inst)}
  $('mAdmin').classList.toggle('hidden',!isStaff);
}
let scVisitor=false,scSent=false;const SC_T='Share your contact with the profile owner';
/* keyboard open (in-app browsers resize the page): keep the sheet inside the visible area so nothing overlaps */
function fitSc(){
  const vv=window.visualViewport,h=vv?vv.height:innerHeight,pn=$('scPanel');if(!pn)return;
  document.documentElement.style.setProperty('--vvh',h+'px');
  fitSc.base=Math.max(fitSc.base||0,innerHeight,h);pn.classList.toggle('kb',h<fitSc.base*0.8);
  if(pn.classList.contains('open')&&document.activeElement&&pn.contains(document.activeElement))
    setTimeout(()=>{try{document.activeElement.scrollIntoView({block:'center',behavior:'auto'})}catch(e){}},60);
}
if(window.visualViewport){visualViewport.addEventListener('resize',fitSc)}
addEventListener('orientationchange',()=>{fitSc.base=0;setTimeout(fitSc,300)});
/* bottom bar for visitors: open form, folded "Share my contact" pill, or gone (after sending, until the page is refreshed) */
function setSc(open,keep){
  if(!keep){if(open)sessionStorage.removeItem('sc_min');else sessionStorage.setItem('sc_min','1')}
  if(open)$('scStatus').textContent=SC_T;
  const show=scVisitor&&!scSent,pn=$('scPanel');
  pn.classList.remove('hidden');                       /* always in the page so it can slide */
  pn.classList.toggle('open',show&&open);pn.setAttribute('aria-hidden',show&&open?'false':'true');
  $('scBd').classList.toggle('on',show&&open);if(open){fitSc();const tt=document.getElementById('lqToast');if(tt)tt.classList.remove('on')}
  $('scBtn').classList.toggle('hidden',!show||open);
  document.body.classList.toggle('sc-open',show&&open);document.body.classList.toggle('sc-pill',show&&!open);
  document.body.classList.toggle('is-visitor',scVisitor);
  if(!show)setTimeout(()=>pn.classList.add('hidden'),420);
}
const ico=k=>`<svg viewBox="0 0 24 24">${ICONS[k].svg.replace(/currentColor/g,ICONS[k].color)}</svg>`;
function buildSharePanel(){
  if(!$('scBd')){const bd=document.createElement('div');bd.id='scBd';bd.onclick=()=>setSc(false);document.body.appendChild(bd)}
  $('scPanel').innerHTML=`<div class="sch"><h4 id="scStatus">${SC_T}</h4><button id="scMin" type="button" aria-label="Close"><svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg></button></div>
  <p class="scs">Add your name and one way to reach you. It goes straight to their inbox.</p>
  <div class="scg">
  <label class="scf1"><span class="sci">Aa</span><input id="scName" type="text" placeholder="Your name" maxlength="80" autocomplete="name"></label>
  <div class="scrow">
    <select id="scKind" aria-label="Contact type"><option value="phone" selected>Phone</option><option value="facebook">Facebook</option><option value="instagram">Instagram</option></select>
    <input id="scVal" type="tel" placeholder="Phone number" maxlength="200" autocapitalize="off" autocomplete="tel">
  </div>
  <button class="btn" id="scSend" type="button">Send</button>
  </div>`;
  const PH={phone:['Phone number','tel'],facebook:['Facebook name or link','text'],instagram:['@instagram','text']};
  $('scKind').onchange=()=>{const k=$('scKind').value;$('scVal').placeholder=PH[k][0];$('scVal').type=PH[k][1]};
  $('scMin').onclick=()=>setSc(false);
  $('scSend').onclick=async()=>{
    const v=id=>$(id).value.trim(),st=$('scStatus');
    if(!v('scName')){st.textContent='Please enter your name.';return}
    if(!v('scVal')){st.textContent='Please add a way to reach you.';return}
    const k='sc_'+currentCardUid;
    if(Date.now()-(+localStorage.getItem(k)||0)<60000){st.textContent='Already sent. Try again in a minute.';return}
    const kind=$('scKind').value;
    st.textContent='Sending...';
    const{data,error}=await supabaseClient.rpc('share_contact',{p_card_uid:currentCardUid,p_name:v('scName'),p_instagram:kind==='instagram'?v('scVal'):'',p_facebook:kind==='facebook'?v('scVal'):'',p_phone:kind==='phone'?v('scVal'):'',p_link:''});
    if(error||data!==true){st.textContent='Could not send. Try again later.';return}
    localStorage.setItem(k,Date.now());st.textContent='Sent! The owner will see it.';setTimeout(()=>{scSent=true;setSc(false,true)},1800);
    ['scName','scVal'].forEach(id=>$(id).value='');
  };
}

