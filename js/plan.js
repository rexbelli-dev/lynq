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
  applyPlan();render();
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

function openPlanSheet(o){
  o=o||{};if(!PLAN)return;
  const cur=PLAN.plan,ci=PLAN_ORDER.indexOf(cur);
  const head=o.welcome
    ?`<div class="pl-ic">${planSvg(PLAN_ICON[cur])}</div><h3>Welcome to LYNQ!</h3><p class="pl-lead">Your profile is live. You are on the <b>${PLAN_NAME[cur]}</b> plan. Here is what each plan includes.</p>`
    :`<div class="pl-ic">${planSvg(PLAN_ICON[cur])}</div><h3>Your plan: ${PLAN_NAME[cur]}</h3><p class="pl-lead">Here is what each plan includes and what it unlocks.</p>`;
  const cards=PLAN_ORDER.map((k,i)=>{
    const I=PLAN_INFO[k],on=i<=ci;
    return `<div class="pl-c${k===cur?' cur':''}"><div class="pl-h"><span class="pl-i">${planSvg(PLAN_ICON[k])}</span><div><b>${PLAN_NAME[k]}</b><small>${esc(I.tag)}</small></div>${k===cur?'<em>Your plan</em>':''}</div>`
      +`<div class="pl-p"><b>${I.price}</b><span>${esc(I.priceNote)}</span></div><p class="pl-b">${esc(I.best)}</p><ul>${I.adds.map(f=>`<li class="${on?'on':'off'}">${planSvg(on?'check':'lock')}<span>${esc(f)}</span></li>`).join('')}</ul>${on?'':`<div class="pl-u">Unlocks with ${PLAN_NAME[k]}</div>`}</div>`;
  }).join('');
  const foot=(cur!=='premium'?'<button class="gbtn primary" id="plsUp" type="button">Ask about upgrading on Instagram</button>':'')+`<button class="gbtn" type="button" data-pls-close>${o.welcome?'Got it':'Close'}</button>`;
  $('plsBody').innerHTML=head+cards+`<div style="display:grid;gap:8px;margin-top:4px">${foot}</div>`;
  $('plsBox').scrollTop=0;$('plsOv').classList.add('open');$('plsOv').setAttribute('aria-hidden','false');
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
$('plsOv').addEventListener('click',e=>{
  if(e.target===$('plsOv')||e.target.closest('[data-pls-close]'))closePlanSheet();
  else if(e.target.closest('#plsUp'))window.open(UPGRADE_URL,'_blank','noopener');
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePlanSheet()});

/* shown when the owner tries to add more links than their plan allows */
async function planLimitNudge(){
  const next=PLAN&&PLAN.plan==='student_pro'?'Business':PLAN&&PLAN.plan==='business'?'Premium':'';
  const more=next==='Business'?15:next==='Premium'?30:0;
  const text='Your '+PLAN_NAME[PLAN.plan]+' plan allows up to '+planLinks()+' links. Remove one to add another.'+(next?' '+next+' allows up to '+more+'.':'');
  if(!next){lynqAlert(text,'Link limit reached');return}
  if(await lynqDialog({title:'Link limit reached',text,ok:'Upgrade on Instagram',cancel:true,cancelText:'Not now'}))window.open(UPGRADE_URL,'_blank','noopener');
}
