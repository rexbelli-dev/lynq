/* js/plan.js
   Plans: Basic (Student / Professional), Business, Premium.
   - hides what the owner's plan does not include
   - plan pill beside the menu button (owner) / plan badge (visitors, Business and Premium only)
   - plan sheet that explains each plan, and the welcome pop-up after the set-up wizard
   The limits live in the database (table plan_limits, sql/23-plans.sql) and are enforced there.
   PLAN stays null (no limits, nothing shown) until the database answers, so nothing breaks if the SQL is not run yet.
   (Part of LYNQ 2027. See README.md, 'Where to change what'.) */
let PLAN=null;
const planOk=f=>!PLAN||PLAN[f]!==false;
const planLinks=()=>PLAN&&PLAN.max_links>0?PLAN.max_links:Infinity;

const PLAN_ORDER=['student_pro','business','premium'];
const PLAN_NAME={student_pro:'Basic',business:'Business',premium:'Premium'};
const PLAN_ICON={student_pro:'user',business:'store',premium:'crown'};
/* Wording of the plan sheet. 'adds' = what that plan unlocks on top of the one before it. */
const PLAN_INFO={
 student_pro:{price:'\u20B1250',priceNote:'Card included. No extra cost.',tag:'For students and young professionals',best:'A complete profile for students and young professionals who want one tap to share who they are.',
  adds:['Up to 8 links','Education roadmap and work experience','All preset and special themes','Your own QR code and share link','Visitor notes and shared contacts inbox','Referral code']},
 business:{price:'\u20B1350',priceNote:'Card + Business plan',tag:'For shops, freelancers and small businesses',best:'For salons, cafes, online sellers, freelancers and small businesses that want customers to book or order.',
  adds:['Up to 15 links','Business mode: list services and products with prices','Up to 3 pictures displayed on your profile','Book now or Order now button and a status badge','Analytics: taps and most-clicked links','Business badge on your profile']},
 premium:{price:'\u20B1450',priceNote:'Card + Premium plan',tag:'For professionals, creators and teams',best:'For professionals, creators and growing brands who want everything and the most room to stand out.',
  adds:['Up to 30 links','Custom color theme: pick any color you like','Premium badge on your profile','Everything in Business']}
};
const planSvg=n=>uiIcon(n);

async function loadPlan(){
  try{const{data,error}=await supabaseClient.rpc('my_plan');PLAN=(!error&&data&&data.plan)?data:null}catch(_e){PLAN=null}
  if(!PLAN)return;
  PLAN.badge=PLAN.plan!=='student_pro';
  /* match what the database will keep when this profile is saved */
  if(!planOk('biz')){delete state.biz;state.photos=[]}
  if(!planOk('custom_theme')&&state.themeKey==='custom'){state.themeKey='clean-light';localStorage.setItem('lynq_theme_key','clean-light')}
  if(Array.isArray(state.links)&&state.links.length>planLinks())state.links=state.links.slice(0,planLinks());
  applyPlan();render();loadPlanReqs();
}
function applyPlan(){
  document.querySelectorAll('[data-plan]').forEach(el=>el.classList.toggle('plan-off',!planOk(el.dataset.plan)));
  const h=document.querySelector('.ed-head p');if(h&&PLAN)h.textContent='Tap a section to open it. Your plan: '+PLAN_NAME[PLAN.plan];
  drawPlanPill();
}

/* The pill beside the menu button. Owner: always, with the plan name. Visitors: a round badge, only for Business / Premium
   profiles whose owner has not switched it off (state.plan is stamped by the database when the profile is saved). */
function drawPlanPill(){
  const b=$('planPill');if(!b)return;
  let key='',icon=false;
  if(isOwner&&PLAN)key=PLAN.plan;
  else if(!isOwner&&(state.plan==='business'||state.plan==='premium')&&state.showPlan!==false){key=state.plan;icon=true}
  if(!PLAN_NAME[key]){b.classList.add('hidden');return}
  b.classList.remove('hidden');b.classList.toggle('ico',icon);b.dataset.k=key;
  b.innerHTML=planSvg(PLAN_ICON[key])+(icon?'':`<span>${PLAN_NAME[key]}</span>`);
  b.setAttribute('aria-label',icon?PLAN_NAME[key]+' profile. Tap to learn what this means':'Your plan: '+PLAN_NAME[key]+'. Tap to see what is included');
}

function plDots(){
  const r=$('plRail');if(!r)return;let best=0,d=1e9;[...r.children].forEach((c,i)=>{const x=Math.abs(c.offsetLeft+c.offsetWidth/2-(r.scrollLeft+r.clientWidth/2));if(x<d){d=x;best=i}});
  [...$('plDots').children].forEach((e,i)=>e.classList.toggle('on',i===best));
}
function openPlanSheet(o){
  o=o||{};if(!PLAN)return;
  const cur=PLAN.plan,ci=PLAN_ORDER.indexOf(cur);
  const head=o.welcome
    ?`<div class="pl-ic">${planSvg(PLAN_ICON[cur])}</div><h3>Welcome to LYNQ!</h3><p class="pl-lead">Your profile is live. You are on the <b>${PLAN_NAME[cur]}</b> plan. Here is what each plan includes.</p>`
    :`<div class="pl-ic">${planSvg(PLAN_ICON[cur])}</div><h3>Your plan: ${PLAN_NAME[cur]}</h3><p class="pl-lead">Here is what each plan includes and what it unlocks.</p>`;
  const cards=PLAN_ORDER.map((k,i)=>{
    const I=PLAN_INFO[k],on=i<=ci,diff=PLAN_PRICE[k]-PLAN_PRICE[cur];
    return `<article class="pl-c t-${k}${k===cur?' cur':''}" data-k="${k}"><div class="pl-top"><span class="pl-i">${planSvg(PLAN_ICON[k])}</span>${k===cur?'<em>You are here</em>':on?'<em class="dim">Included</em>':''}</div>`
      +`<h4>${PLAN_NAME[k]}</h4><p class="pl-tag">${esc(I.tag)}</p>`
      +`<div class="pl-p"><b>${I.price}</b><span>${esc(I.priceNote)}</span></div><p class="pl-b">${esc(I.best)}</p>`
      +`<ul>${I.adds.map(f=>`<li class="${on?'on':'off'}"><i>${planSvg(on?'check':'lock')}</i><span>${esc(f)}</span></li>`).join('')}</ul>`
      +(on?'':(pendingPlanReq()?`<div class="pl-u">Request in progress</div>`:`<button class="gbtn primary pl-up" data-up="${k}" type="button">Upgrade for ${planPeso(diff)} more</button>`))+`</article>`;
  }).join('');
  const dots=PLAN_ORDER.map((k,i)=>`<i class="${i===ci?'on':''}"></i>`).join('');
  const pr=pendingPlanReq();
  const foot=(pr?`<p class="up-note"><b>${esc(pr.ticket_no)}</b> is being checked. See it under the bell icon.</p>`:'')
    +`<p class="up-note">Your plan belongs to your Google account for good. Plans cannot be downgraded or refunded. A Business or Premium card upgrades your account automatically when you claim it.</p>`
    +`<button class="gbtn" type="button" data-pls-close>${o.welcome?'Got it':'Close'}</button>`;
  $('plsBody').innerHTML=head+`<div class="pl-rail" id="plRail">${cards}</div><div class="pl-dots" id="plDots">${dots}</div><div style="display:grid;gap:8px;margin-top:4px">${foot}</div>`;
  $('plsBox').scrollTop=0;
  const rail=$('plRail'),tgt=rail.children[Math.min(ci+(o.welcome?0:1),PLAN_ORDER.length-1)];
  $('plsOv').classList.add('open');requestAnimationFrame(()=>{rail.scrollLeft=tgt.offsetLeft-(rail.clientWidth-tgt.offsetWidth)/2;plDots()});
  rail.addEventListener('scroll',plDots,{passive:true});$('plsOv').classList.add('open');$('plsOv').setAttribute('aria-hidden','false');
}
/* what a visitor sees when they tap a Business / Premium badge */
function openVisitorPlan(k){
  const biz=k==='business';
  $('plsBody').innerHTML=`<div class="pl-ic">${planSvg(PLAN_ICON[k])}</div><h3>${biz?'Business profile':'Premium profile'}</h3>`
    +`<p class="pl-lead">${biz?'This LYNQ is on the Business plan. Business profiles can list their services and products with prices and photos, and add a Book now or Order now button.'
       :'This LYNQ is on the Premium plan: the most links, a custom color theme and every Business feature.'}</p>`
    +`<p class="pl-lead" style="font-size:11.5px;color:rgba(255,255,255,.45)">This badge shows the plan the owner is on. It is not a verification of the owner.</p>`
    +`<div style="display:grid;gap:8px;margin-top:4px"><button class="gbtn primary" type="button" data-pls-close>Close</button></div>`;
  $('plsBox').scrollTop=0;$('plsOv').classList.add('open');$('plsOv').setAttribute('aria-hidden','false');
}
/* closing shrinks the sheet into the pill in the top-right corner */
function closePlanSheet(){
  const ov=$('plsOv'),box=$('plsBox'),pill=$('planPill');
  if(!ov.classList.contains('open'))return;
  ov.setAttribute('aria-hidden','true');
  if(pill&&!pill.classList.contains('hidden')&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
    const a=box.getBoundingClientRect(),p=pill.getBoundingClientRect();
    const dx=(p.left+p.width/2)-(a.left+a.width/2),dy=(p.top+p.height/2)-(a.top+a.height/2);
    box.style.transition='transform .6s cubic-bezier(.5,0,.2,1),opacity .5s ease .1s';
    box.style.transform=`translate(${dx}px,${dy}px) scale(.06)`;box.style.opacity='0';
    ov.classList.add('min');ov.classList.remove('open');
    setTimeout(()=>{ov.classList.remove('min');box.style.transition=box.style.transform=box.style.opacity='';pill.classList.add('pop');setTimeout(()=>pill.classList.remove('pop'),950)},620);
  }else ov.classList.remove('open');
}
/* shown once, right after a new owner finishes the set-up wizard */
async function planWelcome(){
  if(!isOwner||!curSession)return;
  const key='lynq_plan_welcome_'+curSession.user.id;
  try{if(localStorage.getItem(key))return}catch(_e){}
  if(!PLAN)await loadPlan();
  if(!PLAN)return;
  try{localStorage.setItem(key,'1')}catch(_e){}
  setTimeout(()=>openPlanSheet({welcome:true}),350);
}

$('planPill').addEventListener('click',()=>{if(isOwner)openPlanSheet({});else if(state.plan==='business'||state.plan==='premium')openVisitorPlan(state.plan)});
$('plsOv').addEventListener('change',e=>{if(e.target.id==='upFile')pickProof(e.target)});
$('plsOv').addEventListener('click',e=>{
  if(e.target===$('plsOv')||e.target.closest('[data-pls-close]'))closePlanSheet();
  else if(e.target.closest('[data-up]'))openUpgrade(e.target.closest('[data-up]').dataset.up);
  else if(e.target.closest('#upQrBtn'))openQrZoom();
  else if(e.target.closest('#upBack'))openPlanSheet({});
  else if(e.target.closest('#upSend'))submitUpgrade();
  else if(e.target.closest('#upSeeReq')){closePlanSheet();openNotifs()}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePlanSheet()});

/* shown when the owner tries to add more links than their plan allows */
async function planLimitNudge(){
  const next=PLAN&&PLAN.plan==='student_pro'?'Business':PLAN&&PLAN.plan==='business'?'Premium':'';
  const more=next==='Business'?15:next==='Premium'?30:0;
  const text='Your '+PLAN_NAME[PLAN.plan]+' plan allows up to '+planLinks()+' links. Remove one to add another.'+(next?' '+next+' allows up to '+more+'.':'');
  if(!next){lynqAlert(text,'Link limit reached');return}
  const pr=pendingPlanReq();
  if(pr){lynqAlert(text+' Your request '+pr.ticket_no+' is being checked.','Link limit reached');return}
  const key=PLAN.plan==='student_pro'?'business':'premium';
  if(await lynqDialog({title:'Link limit reached',text,ok:'Upgrade to '+next,cancel:true,cancelText:'Not now'}))openUpgrade(key);
}


/* ---------- upgrading from inside the app ----------
   The customer pays the price difference by GCash, uploads a screenshot and sends a request. A founder checks it in
   Admin > Plan requests, types the GCash reference number and approves. Everything is also shown under the bell icon. */
const PLAN_PRICE={student_pro:250,business:350,premium:450};   // shown until the database answers (plan_prices)
const planPeso=n=>'₱'+Number(n).toLocaleString('en-PH');
let PLAN_REQS=[],upGc=null,upBlob=null;
const pendingPlanReq=()=>PLAN_REQS.find(r=>r.status==='pending')||null;
async function loadPlanReqs(){
  if(!curSession)return;
  try{const{data}=await supabaseClient.rpc('my_plan_requests');PLAN_REQS=Array.isArray(data)?data:[]}catch(_e){PLAN_REQS=[]}
  try{const{data}=await supabaseClient.rpc('plan_prices');if(data&&data.business)Object.keys(PLAN_PRICE).forEach(k=>{if(data[k])PLAN_PRICE[k]=Number(data[k])})}catch(_e){}
}
function planShrink(file,max){
  return new Promise((res,rej)=>{
    const img=new Image(),u=URL.createObjectURL(file);
    img.onload=()=>{const k=Math.min(1,max/Math.max(img.width,img.height)),w=Math.round(img.width*k),h=Math.round(img.height*k),c=document.createElement('canvas');
      c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);
      c.toBlob(b=>{URL.revokeObjectURL(u);b?res(b):rej(new Error('image'))},'image/jpeg',.85)};
    img.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('Could not read that image.'))};img.src=u;
  });
}
async function openUpgrade(k){
  if(!PLAN||!PLAN_NAME[k])return;
  const cur=PLAN.plan,diff=PLAN_PRICE[k]-PLAN_PRICE[cur];
  if(diff<=0)return;
  if(pendingPlanReq()){lynqAlert('Your request '+pendingPlanReq().ticket_no+' is still being checked. Please wait for it to finish.','Request in progress');return}
  upBlob=null;
  if(!upGc){upGc={};try{const{data}=await supabaseClient.rpc('shop_config');if(data&&typeof data==='object')upGc=data}catch(_e){}}
  const who=[upGc.gcash_name?'Account name: '+upGc.gcash_name:'',upGc.gcash_number?'Number: '+upGc.gcash_number:''].filter(Boolean).join(' | ');
  $('plsBody').innerHTML=`<div class="pl-ic">${planSvg(PLAN_ICON[k])}</div><h3>Upgrade to ${PLAN_NAME[k]}</h3>`
    +`<p class="pl-lead">You only pay the difference: <b>${planPeso(diff)}</b> (${PLAN_NAME[k]} ${planPeso(PLAN_PRICE[k])} minus your ${PLAN_NAME[cur]} ${planPeso(PLAN_PRICE[cur])}).</p>`
    +`<ol class="up-steps2"><li class="on"><b>1</b>Pay</li><li><b>2</b>Upload</li><li><b>3</b>Send</li></ol>`
    +`<div class="up-pay"><button type="button" class="up-qr" id="upQrBtn" aria-label="Enlarge the GCash QR code"><img id="upQr" src="${esc(typeof GCASH_QR_URL!=='undefined'?GCASH_QR_URL:'')}" alt="GCash QR code" onerror="this.parentNode.classList.add('bad')"><span>Tap to enlarge</span></button><div><b>Pay ${planPeso(diff)} with GCash</b><span>${esc(who||'Scan the QR code')}</span><span class="up-tip">Tip: tap the QR, save it, then pick it from your photos inside GCash (Pay QR &rarr; Upload).</span></div></div>`
    +`<div class="up-contact"><b>Questions about your payment?</b><div class="up-links"><a href="${esc(typeof CONTACT_IG!=='undefined'?CONTACT_IG:'#')}" target="_blank" rel="noopener noreferrer">Instagram @lynq.ph</a><a href="mailto:${esc(typeof CONTACT_EMAIL!=='undefined'?CONTACT_EMAIL:'')}">${esc(typeof CONTACT_EMAIL!=='undefined'?CONTACT_EMAIL:'')}</a></div>`
    +`<p>These are LYNQ's only official contacts. We never ask for your password or a one-time code, and we only accept payment through the GCash account shown here. Only LYNQ's founders can see your screenshot, and it is used only to confirm this payment.</p></div>`
    +`<label class="up-file" for="upFile"><span id="upFileTxt">Upload payment screenshot</span></label><input type="file" id="upFile" accept="image/*" hidden><img id="upPrev" class="up-prev" alt="" hidden>`
    +`<textarea id="upNote" class="up-note-in" maxlength="300" rows="2" placeholder="Note for our team (optional)"></textarea>`
    +`<label class="up-agree"><input type="checkbox" id="upAgree"><span>I understand plans cannot be downgraded or refunded, and my plan stays with my Google account.</span></label>`
    +`<p class="up-err" id="upErr" role="alert"></p>`
    +`<div style="display:grid;gap:8px"><button class="gbtn primary" id="upSend" data-to="${k}" type="button">Send request</button><button class="gbtn" id="upBack" type="button">Back</button></div>`;
  $('plsBox').scrollTop=0;$('plsOv').classList.add('open');$('plsOv').setAttribute('aria-hidden','false');
}
async function pickProof(inp){
  const f=inp.files[0],err=$('upErr');err.textContent='';upBlob=null;
  if(!f){$('upPrev').hidden=true;$('upFileTxt').textContent='Upload payment screenshot';return}
  if(f.size>20*1024*1024){err.textContent='That image is too large (max 20 MB).';inp.value='';return}
  try{upBlob=await planShrink(f,1600)}catch(ex){err.textContent=ex.message||'Could not read that image.';inp.value='';return}
  $('upPrev').src=URL.createObjectURL(upBlob);$('upPrev').hidden=false;$('upFileTxt').textContent='Change screenshot';
}
async function submitUpgrade(){
  const err=$('upErr'),btn=$('upSend'),to=btn.dataset.to;err.textContent='';
  if(!upBlob){err.textContent='Please upload your payment screenshot.';return}
  if(!$('upAgree').checked){err.textContent='Please tick the box to continue.';return}
  btn.disabled=true;btn.textContent='Sending...';
  try{
    const path=curSession.user.id+'/'+Date.now()+'.jpg';
    const up=await supabaseClient.storage.from('plan-proofs').upload(path,upBlob,{contentType:'image/jpeg'});
    if(up.error)throw new Error('Could not upload your screenshot. Please try again.');
    const{data,error}=await supabaseClient.rpc('request_plan_upgrade',{p_to:to,p_proof_path:path,p_note:$('upNote').value.trim()||null});
    if(error){try{await supabaseClient.storage.from('plan-proofs').remove([path])}catch(_e){}throw new Error(String(error.message||'').replace(/^.*?:\s*/,'')||'Could not send your request.')}
    await loadPlanReqs();if(typeof loadNotifs==='function')loadNotifs();
    $('plsBody').innerHTML=`<div class="pl-ic">${planSvg('check')}</div><h3>Request sent</h3>`
      +`<p class="pl-lead"><b>${esc(data.ticket_no)}</b> &middot; ${planPeso(data.amount)} for ${PLAN_NAME[to]}</p>`
      +`<p class="pl-lead">An admin will verify your payment screenshot and details. Your request is saved as a ticket under the bell icon, where you can follow every update.</p>`
      +`<div style="display:grid;gap:8px"><button class="gbtn primary" id="upSeeReq" type="button">See my request</button><button class="gbtn" type="button" data-pls-close>Close</button></div>`;
  }catch(ex){err.textContent=ex.message||'Something went wrong. Please try again.';btn.disabled=false;btn.textContent='Send request'}
}

/* the ticket shown at the top of the bell panel */
function planReqHtml(){
  const L=PLAN_REQS.slice(0,5);if(!L.length)return '';
  const txt={pending:'An admin is checking your payment screenshot and details.',approved:'Payment confirmed. Your plan is now active.',rejected:'We could not confirm this payment. You can send a new request.',cancelled:'You cancelled this request.'};
  const nm={pending:'Pending',approved:'Approved',rejected:'Not approved',cancelled:'Cancelled'};
  return `<div class="prq-wrap"><div class="prq-title">Plan requests</div>`+L.map(r=>`<div class="prq"><div class="prq-h"><b>${esc(r.ticket_no)}</b><span class="prq-s s-${esc(r.status)}">${esc(nm[r.status]||r.status)}</span></div>`
    +`<div class="prq-t">Upgrade to ${esc(r.to_label||PLAN_NAME[r.to_plan]||r.to_plan)} &middot; ${planPeso(r.amount)}</div><div class="prq-m">${esc(txt[r.status]||'')}${r.admin_note?` <i>Note: ${esc(r.admin_note)}</i>`:''}</div>`
    +`<div class="prq-d">Sent ${new Date(r.created_at).toLocaleString()}${r.reviewed_at?' &middot; Updated '+new Date(r.reviewed_at).toLocaleString():''}</div>`
    +(r.status==='pending'?`<button class="btn prq-x" data-pr-cancel="${esc(r.id)}" type="button">Cancel request</button>`:'')+`</div>`).join('')+`</div>`;
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-pr-cancel]');if(!b)return;
  if(!await lynqDialog({title:'Cancel this request?',text:'If you already paid, please message us so we can sort it out. Plans are non-refundable.',ok:'Cancel request',cancel:true,cancelText:'Keep it'}))return;
  const{error}=await supabaseClient.rpc('cancel_plan_request',{p_id:b.dataset.prCancel});
  if(error)return;
  await loadPlanReqs();await loadNotifs();drawNotifs();
});

/* tap the GCash QR to see it full size and save it (so it can be uploaded from the photo library inside GCash) */
function openQrZoom(){
  const src=($('upQr')||{}).src;if(!src)return;
  const o=document.createElement('div');o.className='qrz';o.setAttribute('role','dialog');o.setAttribute('aria-label','GCash QR code');
  o.innerHTML=`<div class="qrz-in"><img src="${esc(src)}" alt="GCash QR code"><p>Save this picture, then upload it from your photos in GCash. You can also take a screenshot.</p><div class="qrz-b"><button class="gbtn primary" id="qrzSave" type="button">Save QR</button><button class="gbtn" id="qrzX" type="button">Close</button></div></div>`;
  document.body.appendChild(o);
  const close=()=>o.remove();
  o.addEventListener('click',async e=>{
    if(e.target===o||e.target.id==='qrzX'){close();return}
    if(e.target.id==='qrzSave'){
      try{
        const blob=await (await fetch(src,{mode:'cors'})).blob();
        const f=new File([blob],'LYNQ-GCash-QR.png',{type:blob.type||'image/png'});
        if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'LYNQ GCash QR'});return}
        const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='LYNQ-GCash-QR.png';document.body.appendChild(a);a.click();a.remove();
      }catch(_e){window.open(src,'_blank','noopener')}   /* last resort: open the picture so it can be pressed and held to save */
    }
  });
}
