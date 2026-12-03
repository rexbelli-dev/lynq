/* js/plan.js
   Plans: Basic (Student / Professional), Business, Premium.
   - hides what the owner's plan does not include
   - plan pill beside the menu button (owner) / plan badge (visitors, Business and Premium only)
   - plan sheet that explains each plan, and the welcome pop-up after the set-up wizard
   The limits live in the database (table plan_limits, sql/23-plans.sql) and are enforced there.
   PLAN stays null (no limits, nothing shown) until the database answers, so nothing breaks if the SQL is not run yet.
   (Part of LYNQ 2027. See README.md, 'Where to change what'.) */
/* The styles for the upgrade screens live here, so they always match this script (no stale-stylesheet mix-ups). */
(function(){if(document.getElementById('planCss'))return;const s=document.createElement('style');s.id='planCss';s.textContent=`
.prq-act{display:grid;gap:6px;margin-top:8px}.prq-act .prq-x{margin-top:0}
/* Education and Work boxes: no border (any theme) */
.eduroadmap-box,html[data-theme] .eduroadmap-box{border:0!important;box-shadow:none!important}
.pl-wrap{position:relative}
#plsOv.open{visibility:visible!important}
.pl-arr{display:none}
@media(hover:hover) and (pointer:fine){
  .pl-arr{display:flex;position:absolute;top:0;bottom:10px;width:46px;z-index:2;align-items:center;border:0;padding:0;cursor:pointer;color:#fff;font-size:40px;line-height:1;font-family:inherit;opacity:.35;transition:opacity .2s;justify-content:center}
  .pl-arr.l{left:-16px;background:linear-gradient(90deg,rgba(255,255,255,.14),transparent)}
  .pl-arr.r{right:-16px;background:linear-gradient(270deg,rgba(255,255,255,.14),transparent)}
  .pl-arr:hover{opacity:.85}
  .pl-arr.off{opacity:0;pointer-events:none}
}
/* ---- plan sheet ---- */
.dlg.min{opacity:1;background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none;transition:background .5s,backdrop-filter .5s}
.pls-box{max-width:420px;max-height:88vh;overflow-y:auto;align-items:stretch;text-align:left;gap:10px;padding:22px 16px 16px}
.pls-box h3,.pls-box .pl-lead{text-align:center}
.pls-box .pl-lead{margin:0 0 4px;font-size:13px;line-height:1.5;color:rgba(255,255,255,.66)}
.pl-ic{width:56px;height:56px;border-radius:50%;margin:0 auto;display:flex;align-items:center;justify-content:center;background:var(--accent,#D6248F);color:#fff}
.pl-ic svg{width:28px;height:28px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.pls-box .gbtn{width:100%}

/* ---------- upgrade a plan from inside the app ---------- */
.pl-up{margin-top:10px;width:100%}
.up-note{margin:2px 2px 0;font-size:11.5px;line-height:1.45;color:rgba(255,255,255,.55);text-align:center}
.up-file{display:block;text-align:center;padding:12px;border:1.5px dashed rgba(255,255,255,.3);border-radius:14px;font-size:14px;cursor:pointer;color:#fff}
.up-file:hover{border-color:var(--accent,#D6248F)}
.up-prev{max-height:170px;max-width:100%;object-fit:contain;border-radius:12px;align-self:center;background:#fff}
.up-note-in{width:100%;box-sizing:border-box;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#fff;padding:10px;font:inherit;font-size:13px;resize:none}
.up-agree{display:flex;gap:9px;align-items:flex-start;font-size:12.5px;line-height:1.4;color:rgba(255,255,255,.78);cursor:pointer}
.up-agree input{margin-top:2px;flex:none}
.up-err{min-height:16px;margin:0;font-size:12.5px;color:#ff8a8a;text-align:center}
/* the ticket in the bell panel */
.prq-wrap{margin-bottom:12px}
.prq-title{font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--sub);margin-bottom:6px}
.prq{border:1px solid rgba(127,127,127,.35);border-radius:14px;padding:10px 12px;margin-bottom:8px;background:rgba(127,127,127,.07)}
.prq-h{display:flex;justify-content:space-between;align-items:center;gap:8px;color:var(--text)}
.prq-s{font-size:11px;font-weight:700;padding:3px 9px;border-radius:99px;background:rgba(127,127,127,.2);color:var(--text)}
.prq-s.s-pending{background:#f5b94233;color:#c98700}.prq-s.s-approved{background:#2fb86a33;color:#1f9a55}.prq-s.s-rejected{background:#e5484d33;color:#d13438}
.prq-t{font-size:14px;color:var(--text);margin-top:4px}
.prq-m{font-size:13px;margin-top:3px;color:var(--sub);overflow-wrap:anywhere}
.prq-d{font-size:11px;margin-top:4px;color:var(--sub)}
.prq-x{margin-top:8px;width:100%}


/* ---------- plan sheet v2: swipeable tier cards ---------- */
.pl-rail{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;margin:4px -16px 0;padding:6px 16px 10px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.pl-rail::-webkit-scrollbar{display:none}
.pl-c{--tc:#5eead4;--tg:rgba(94,234,212,.18);flex:0 0 84%;scroll-snap-align:center;position:relative;overflow:hidden;border-radius:26px;padding:18px 16px 16px;color:#fff;border:1px solid rgba(255,255,255,.1);background:linear-gradient(160deg,#1d3a4a,#101c25);display:flex;flex-direction:column}
.pl-c.t-business{--tc:#fbbf24;--tg:rgba(251,191,36,.2);background:linear-gradient(160deg,#5a2b12,#25110a)}
.pl-c.t-premium{--tc:#f9a8d4;--tg:rgba(249,168,212,.24);background:linear-gradient(155deg,#521a4f,#190a26 70%)}
.pl-c::before{content:"";position:absolute;right:-60px;top:-60px;width:190px;height:190px;border-radius:50%;background:radial-gradient(circle,var(--tg),transparent 68%);pointer-events:none}
.pl-c.t-premium::after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.12) 50%,transparent 60%);background-size:260% 100%;background-position:160% 0;animation:plshine 4.2s ease-in-out infinite;pointer-events:none}
.pl-c.cur{box-shadow:0 0 0 2px var(--tc),0 18px 40px -22px var(--tc)}
.pl-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.pl-i{width:40px;height:40px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:var(--tg);border:1px solid color-mix(in srgb,var(--tc) 45%,transparent)}
.pl-i svg{width:20px;height:20px;fill:none;stroke:var(--tc);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.pl-top em{font-style:normal;font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#14101a;background:var(--tc);padding:4px 9px;border-radius:99px}
.pl-top em.dim{background:rgba(255,255,255,.14);color:rgba(255,255,255,.8)}
.pl-c h4{margin:12px 0 0;font-size:24px;letter-spacing:-.02em;font-weight:800}
.pl-tag{margin:2px 0 0;font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:var(--tc);font-weight:700}
.pl-p{display:flex;align-items:baseline;gap:8px;margin-top:12px;flex-wrap:wrap}
.pl-p b{font-size:38px;line-height:1;letter-spacing:-.03em;font-weight:800}
.pl-p span{font-size:12px;color:rgba(255,255,255,.62)}
.pl-b{margin:8px 0 12px;font-size:12.5px;line-height:1.5;color:rgba(255,255,255,.74)}
.pl-c ul{list-style:none;margin:0 0 4px;padding:12px 0 0;border-top:1px dashed rgba(255,255,255,.18);display:grid;gap:9px}
.pl-c li{display:flex;gap:9px;align-items:flex-start;font-size:13px;line-height:1.35}
.pl-c li i{width:18px;height:18px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;margin-top:0}
.pl-c li i svg{width:11px;height:11px;fill:none;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.pl-c li.on i{background:var(--tc)}.pl-c li.on i svg{stroke:#14101a}
.pl-c li.off{color:rgba(255,255,255,.6)}.pl-c li.off i{border:1px dashed rgba(255,255,255,.35)}.pl-c li.off i svg{stroke:rgba(255,255,255,.55)}
.pl-u{margin-top:10px;font-size:12px;color:rgba(255,255,255,.6);text-align:center}
.pl-c .pl-up{margin-top:auto}
.pl-c ul+.pl-up,.pl-c ul+.pl-u{margin-top:12px}
.pl-dots{display:flex;gap:6px;justify-content:center;margin:2px 0 4px}
.pl-dots i{width:6px;height:6px;border-radius:99px;background:rgba(255,255,255,.28);transition:width .25s,background .25s}
.pl-dots i.on{width:18px;background:#fff}

/* upgrade form v2 */
.up-steps2{display:flex;gap:6px;list-style:none;margin:0;padding:0;justify-content:center;font-size:12px;color:rgba(255,255,255,.6)}
.up-steps2 li{display:flex;align-items:center;gap:6px;padding:4px 10px 4px 5px;border-radius:99px;background:rgba(255,255,255,.07)}
.up-steps2 b{width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;background:rgba(255,255,255,.18)}
.up-steps2 li.on{color:#fff;background:rgba(255,255,255,.14)}.up-steps2 li.on b{background:var(--accent,#D6248F)}
.up-pay{display:flex;gap:14px;align-items:center;border-radius:20px;padding:12px;background:linear-gradient(135deg,rgba(255,255,255,.1),rgba(255,255,255,.03));border:1px solid rgba(255,255,255,.14)}
.up-qr{position:relative;flex:none;width:112px;height:112px;padding:6px;border:0;border-radius:16px;background:#fff;cursor:zoom-in;overflow:hidden}
.up-qr img{width:100%;height:100%;object-fit:contain;display:block}
.up-qr span{position:absolute;left:0;right:0;bottom:0;padding:3px 0;font-size:10px;font-weight:700;color:#fff;background:rgba(20,16,26,.78)}
.up-qr.bad{display:flex;align-items:center;justify-content:center;color:#444;font-size:11px;padding:8px}.up-qr.bad img{display:none}
.up-pay>div{display:grid;gap:4px;font-size:14px;min-width:0;overflow-wrap:anywhere}
.up-pay>div span{color:rgba(255,255,255,.68);font-size:12.5px}
.up-pay .up-tip{font-size:11.5px;color:rgba(255,255,255,.5)}
.up-contact{border-radius:16px;padding:11px 12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);font-size:13px}
.up-links{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 6px}
.up-links a{color:#fff;text-decoration:none;font-size:12.5px;font-weight:600;padding:7px 12px;border-radius:99px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);overflow-wrap:anywhere}
.up-links a:active{background:rgba(255,255,255,.22)}
.up-contact p{margin:0;font-size:11.5px;line-height:1.5;color:rgba(255,255,255,.58)}
.qrz{position:fixed;inset:0;z-index:10010;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(8,6,12,.9);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.qrz-in{width:min(380px,100%);display:grid;gap:12px;text-align:center;color:#fff}
.qrz-in img{width:100%;max-height:62vh;object-fit:contain;background:#fff;border-radius:22px;padding:12px;box-sizing:border-box}
.qrz-in p{margin:0;font-size:12.5px;color:rgba(255,255,255,.7);line-height:1.5}
.qrz-b{display:grid;grid-template-columns:1fr 1fr;gap:8px}.qrz-b .gbtn{width:100%}

.planpill{width:max-content}
`;document.head.appendChild(s)})();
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

function plReset(){const b=$('plsBox'),o=$('plsOv');b.style.transition=b.style.transform=b.style.opacity='';o.style.transition='';o.style.visibility='';o.classList.remove('min')}
function plNav(d){const r=$('plRail');if(!r)return;const c=r.children[0].offsetWidth+12;r.scrollBy({left:d*c,behavior:'smooth'})}
function plDots(){
  const r=$('plRail');if(!r)return;let best=0,d=1e9;[...r.children].forEach((c,i)=>{const x=Math.abs(c.offsetLeft+c.offsetWidth/2-(r.scrollLeft+r.clientWidth/2));if(x<d){d=x;best=i}});
  [...$('plDots').children].forEach((e,i)=>e.classList.toggle('on',i===best));
  const L=$('plPrev'),R=$('plNext');if(L)L.classList.toggle('off',r.scrollLeft<8);if(R)R.classList.toggle('off',r.scrollLeft>r.scrollWidth-r.clientWidth-8);
}
function openPlanSheet(o){
  o=o||{};if(!PLAN)return;
  plReset();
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
    +`<p class="up-note">Your plan belongs to your Google account for good. Plans cannot be downgraded, and once a plan is granted it cannot be refunded. While an upgrade request is still under review you can cancel it and ask for a refund. A Business or Premium card upgrades your account automatically when you claim it.</p>`
    +`<button class="gbtn" type="button" data-pls-close>${o.welcome?'Got it':'Close'}</button>`;
  $('plsBody').innerHTML=head+`<div class="pl-wrap"><button class="pl-arr l" id="plPrev" type="button" aria-label="Previous plan">&#8249;</button><div class="pl-rail" id="plRail">${cards}</div><button class="pl-arr r" id="plNext" type="button" aria-label="Next plan">&#8250;</button></div><div class="pl-dots" id="plDots">${dots}</div><div style="display:grid;gap:8px;margin-top:4px">${foot}</div>`;
  $('plsBox').scrollTop=0;
  const rail=$('plRail'),tgt=rail.children[Math.min(ci+(o.welcome?0:1),PLAN_ORDER.length-1)];
  $('plsOv').classList.add('open');requestAnimationFrame(()=>{rail.scrollLeft=tgt.offsetLeft-(rail.clientWidth-tgt.offsetWidth)/2;plDots()});
  rail.addEventListener('scroll',plDots,{passive:true});$('plsOv').classList.add('open');$('plsOv').setAttribute('aria-hidden','false');
}
/* what a visitor sees when they tap a Business / Premium badge */
function openVisitorPlan(k){
  plReset();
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
    setTimeout(()=>{ov.style.transition='none';ov.classList.remove('min','open');ov.style.visibility='hidden';pill.classList.add('pop');setTimeout(()=>pill.classList.remove('pop'),950);setTimeout(()=>{if(!ov.classList.contains('open'))plReset()},400)},640);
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
  else if(e.target.closest('#plPrev'))plNav(-1);
  else if(e.target.closest('#plNext'))plNav(1);
  else if(e.target.closest('#upQrBtn'))openQrZoom();
  else if(e.target.closest('#upBack'))openPlanSheet({});
  else if(e.target.closest('#upSend'))submitUpgrade();
  else if(e.target.closest('#upSeeReq')){closePlanSheet();openNotifs()}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePlanSheet();else if($('plsOv').classList.contains('open')&&$('plRail')){if(e.key==='ArrowRight')plNav(1);else if(e.key==='ArrowLeft')plNav(-1)}});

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
    +`<label class="up-agree"><input type="checkbox" id="upAgree"><span>I understand plans cannot be downgraded and are not refundable once granted. While my request is under review I can cancel it and ask for a refund. My plan stays with my Google account.</span></label>`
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
  const txt={pending:'An admin is checking your payment screenshot and details. Your plan has not been changed yet.',approved:'Payment confirmed. Your plan is now active.',rejected:'We could not confirm this payment. You can send a new request.',cancelled:'You cancelled this request.'};
  const nm={pending:'Pending',approved:'Approved',rejected:'Not approved',cancelled:'Cancelled'};
  return `<div class="prq-wrap"><div class="prq-title">Plan requests</div>`+L.map(r=>{
    let st=r.status,label=nm[st]||st,msg=txt[st]||'';
    if(st==='cancelled'&&r.refund_requested){st=r.refund_done_at?'approved':'pending';label=r.refund_done_at?'Refunded':'Refund requested';msg=r.refund_done_at?'Your refund was sent back to your GCash. See the message for the reference number.':'You cancelled and asked for a refund. Your plan was not changed. An admin will send the money back by GCash.'}
    return `<div class="prq"><div class="prq-h"><b>${esc(r.ticket_no)}</b><span class="prq-s s-${esc(st)}">${esc(label)}</span></div>`
    +`<div class="prq-t">Upgrade to ${esc(r.to_label||PLAN_NAME[r.to_plan]||r.to_plan)} &middot; ${planPeso(r.amount)}</div><div class="prq-m">${esc(msg)}${r.admin_note?` <i>Note: ${esc(r.admin_note)}</i>`:''}</div>`
    +`<div class="prq-d">Sent ${new Date(r.created_at).toLocaleString()}${r.reviewed_at?' &middot; Updated '+new Date(r.reviewed_at).toLocaleString():''}</div>`
    +(r.status==='pending'?`<div class="prq-act"><button class="btn prq-x" data-pr-cancel="${esc(r.id)}" type="button">Cancel request</button><button class="btn prq-x" data-pr-cancel="${esc(r.id)}" data-refund="1" type="button">Cancel and ask for a refund</button></div>`:'')+`</div>`}).join('')+`</div>`;
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-pr-cancel]');if(!b)return;
  const refund=!!b.dataset.refund;
  if(!await lynqDialog({title:refund?'Cancel and ask for a refund?':'Cancel this request?',
    text:refund?'Your request is still under review, so your plan has not changed. We will send your payment back to your GCash and update you here.':'Your plan will not change. If you already paid and want your money back, choose "Cancel and ask for a refund" instead.',
    ok:refund?'Ask for a refund':'Cancel request',cancel:true,cancelText:'Keep it'}))return;
  const{error}=await supabaseClient.rpc('cancel_plan_request',{p_id:b.dataset.prCancel,p_refund:refund});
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
