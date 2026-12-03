/* js/plan.js
   Plans: Student / Professional, Business, Premium. Hides what the owner's plan does not include.
   The limits are set in the database (table plan_limits) and enforced there when a profile is saved.
   This file only hides the locked parts so nobody sees buttons they cannot use.
   PLAN stays null (no limits) until the database answers, so nothing breaks if the plans SQL is not run yet.
   (Part of LYNQ 2027. See README.md, 'Where to change what'.) */
let PLAN=null;
const planOk=f=>!PLAN||PLAN[f]!==false;
const planLinks=()=>PLAN&&PLAN.max_links>0?PLAN.max_links:Infinity;

async function loadPlan(){
  try{const{data,error}=await supabaseClient.rpc('my_plan');PLAN=(!error&&data&&data.plan)?data:null}catch(_e){PLAN=null}
  if(!PLAN)return;
  /* match what the database will keep when this profile is saved */
  if(!planOk('biz')){delete state.biz;state.photos=[]}
  if(!planOk('custom_theme')&&state.themeKey==='custom'){state.themeKey='clean-light';localStorage.setItem('lynq_theme_key','clean-light')}
  if(Array.isArray(state.links)&&state.links.length>planLinks())state.links=state.links.slice(0,planLinks());
  applyPlan();render();
}
function applyPlan(){
  document.querySelectorAll('[data-plan]').forEach(el=>el.classList.toggle('plan-off',!planOk(el.dataset.plan)));
  const h=document.querySelector('.ed-head p');if(h&&PLAN&&PLAN.label)h.textContent='Tap a section to open it. Your plan: '+PLAN.label;
}
