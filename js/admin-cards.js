/* js/admin-cards.js
   Cards, Users, Generate cards, Activity log pages. */

/* card designs: one short id per card (d1..d6 or custom). The dropdown choices come from the shop's design list. */
let DES=null;
async function designOpts(){if(DES)return DES;const r=await sb.rpc('admin_design_options');DES=(r&&r.data)||[];return DES}
const desName=id=>((DES||[]).find(x=>x.id===id)||{name:id}).name;
const desSel=(cur,attrs)=>`<select ${attrs}${/style=/.test(attrs)?'':' style="width:auto;max-width:100%"'}><option value="">No design</option>${(DES||[]).map(x=>`<option value="${esc(x.id)}"${x.id===cur?' selected':''}>${esc(x.name)}${x.archived?' (archived)':''}</option>`).join('')}</select>`;
LOADERS.cards=()=>{const p=$('p-cards');if(!p.dataset.ready){p.dataset.ready=1;p.innerHTML=pageHead('Cards','Search, open, block or reset a card')+
  `<div class="seg" id="cPlan" style="margin-bottom:12px"></div><div class="row" style="margin-bottom:14px"><input id="q" placeholder="Search serial or owner email" aria-label="Search cards" style="flex:1;min-width:200px"><button class="btn pri" id="qGo">Search</button></div><div id="cards" class="grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))"></div>`;
  $('cPlan').onclick=e=>{const b=e.target.closest('button[data-p]');if(!b)return;CPLAN=b.dataset.p;loadCards()};
  $('qGo').onclick=loadCards;$('q').addEventListener('keydown',e=>{if(e.key==='Enter')loadCards()})}loadCards()};
let CPLAN='';
const CPLANS=[['','All'],['student_pro','Basic'],['business','Business'],['premium','Premium']];
async function loadCards(){
  $('cPlan').innerHTML=CPLANS.map(x=>`<button data-p="${x[0]}"${CPLAN===x[0]?' class="on"':''}>${x[1]}</button>`).join('');
  const r0=await sb.rpc('admin_cards',{p_search:$('q').value.trim(),p_limit:CPLAN?400:60});let data=r0.data;const error=r0.error;
  if(error||!data){$('cards').innerHTML='<div class="empty">Could not load.</div>';return}
  if(CPLAN&&data.length){const pm=(await sb.rpc('admin_card_plan_map',{p_uids:data.map(c=>c.nfc_uid)})).data;
    if(!pm){$('cards').innerHTML='<div class="empty">Run sql/31-card-plan-filter-delete-orders.sql in the Supabase SQL Editor first.</div>';return}
    data=data.filter(c=>(pm[c.nfc_uid]||'student_pro')===CPLAN)}
  await designOpts();
  const dm=data.length?((await sb.rpc('admin_card_designs',{p_uids:data.map(c=>c.nfc_uid)})).data||{}):{};
  $('cards').innerHTML=data.length?data.map(c=>`<div class="card" style="margin:0"><div class="row sp"><code>${esc(c.nfc_uid)}</code><span>${c.claimed?'<span class="chip g">Claimed</span>':'<span class="chip">Unclaimed</span>'} ${c.disabled?'<span class="chip r">Blocked</span>':''}</span></div>
  <div class="mut sm" style="margin:6px 0 10px">${c.claimed?esc(c.owner_email||'')+(c.owner_name?' · '+esc(c.owner_name):''):'Not claimed yet'} · ${num(c.taps)} taps</div>
  <div class="row" style="margin-bottom:8px"><span class="mut sm">Design</span>${desSel(dm[c.nfc_uid],`data-a="design" data-u="${esc(c.nfc_uid)}" aria-label="Design of ${esc(c.nfc_uid)}"`)}</div>
  <div class="row"><a class="btn sm" target="_blank" rel="noopener" href="${BASE}?card=${encodeURIComponent(c.nfc_uid)}&nt=1">Open</a>
  <button class="btn sm" data-a="dis" data-u="${esc(c.nfc_uid)}" data-v="${!c.disabled}">${c.disabled?'Unblock':'Block'}</button>
  ${c.claimed?`<button class="btn sm dng" data-a="reset" data-u="${esc(c.nfc_uid)}">Reset</button>`:''}</div></div>`).join(''):'<div class="empty">No cards found.</div>';
}
$('p-cards').addEventListener('change',async e=>{const s=e.target.closest('select[data-a="design"]');if(!s)return;await rpc('admin_set_card_design',{p_uids:[s.dataset.u],p_design:s.value},'Design saved')});
$('p-cards').addEventListener('click',async e=>{
  const b=e.target.closest('button[data-a]');if(!b)return;const u=b.dataset.u;
  if(b.dataset.a==='dis'){await rpc('set_card_disabled',{p_uid:u,p_disabled:b.dataset.v==='true'},b.dataset.v==='true'?'Card blocked':'Card unblocked')}
  if(b.dataset.a==='reset'){if(!await confirmBox('Reset '+u+'?','The owner loses this card and its taps, notes and shared contacts. Their profile stays on their account.','Reset card',true))return;await rpc('admin_reset_card',{p_uid:u},'Card reset')}
  loadCards();
});


/* ---------- inventory: unused links, cards on sale, claimed (sold) ---------- */
let STK={tab:'link',rows:[],sel:new Set(),counts:{link:0,opened:0,made:0,sold:0}};
LOADERS.stock=async()=>{const p=$('p-stock');
  if(!p.dataset.ready){p.dataset.ready=1;
    p.innerHTML=pageHead('Inventory','Which card links are on a physical card, which are still unused, and which are already claimed')+
    `<div class="grid kpis" id="stkK"></div>
     <div class="row sp" style="margin-bottom:12px"><div class="seg" id="stkSeg"><button data-t="link">Unused links</button><button data-t="made">On cards (for sale)</button><button data-t="sold">Claimed cards (sold)</button></div>
     <input id="stkQ" placeholder="Search serial or email" aria-label="Search serial or email" style="max-width:240px"></div>
     <div id="stkAct" class="row" style="margin-bottom:12px"></div><div id="stkList"></div>`;
    $('stkSeg').onclick=e=>{const b=e.target.closest('button[data-t]');if(!b)return;STK.tab=b.dataset.t;STK.sel.clear();LOADERS.stock()};
    let t;$('stkQ').addEventListener('input',()=>{clearTimeout(t);t=setTimeout(()=>LOADERS.stock(),300)});
    $('p-stock').addEventListener('click',stkClick);$('p-stock').addEventListener('change',e=>{const c=e.target.closest('input[data-s]');if(!c)return;c.checked?STK.sel.add(c.dataset.s):STK.sel.delete(c.dataset.s);drawStk()});
  }
  const{data,error}=await sb.rpc('admin_stock',{p_stock:STK.tab,p_search:$('stkQ').value.trim(),p_limit:2000});
  if(error||!data){$('stkList').innerHTML='<div class="empty">Could not load. Run sql/6-card-inventory.sql and sql/7-card-inventory-v2.sql in the Supabase SQL Editor first.</div>';return}
  STK.rows=data.rows||[];STK.counts=data.counts||STK.counts;STK.plans={};
  await designOpts();STK.designs={};
  if(STK.rows.length){const dr=await sb.rpc('admin_card_designs',{p_uids:STK.rows.map(r=>r.uid)});if(dr.data)STK.designs=dr.data}
  if(isFounder()&&STK.rows.length){const pr=await sb.rpc('admin_card_plans',{p_uids:STK.rows.map(r=>r.uid)});if(pr.data)STK.plans=pr.data}
  drawStk();
};
function drawStk(){
  const c=STK.counts,L=STK.rows,t=STK.tab,u=t==='link',n=STK.sel.size,opened=L.filter(r=>r.first_seen_at).length;
  $('stkK').innerHTML=`<div class="kpi${t==='link'?' hi':''}"><span>Unused links</span><b>${num(c.link)}</b><small>Not on a physical card yet${c.opened?' · '+num(c.opened)+' opened':''}</small></div><div class="kpi${t==='made'?' hi':''}"><span>On cards (for sale)</span><b>${num(c.made)}</b><small>Written to a card, not claimed yet</small></div><div class="kpi${t==='sold'?' hi':''}"><span>Claimed cards (sold)</span><b>${num(c.sold)}</b><small>Linked to a customer account</small></div>`;
  document.querySelectorAll('#stkSeg button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
  $('stkAct').innerHTML=!L.length||t==='sold'?'':(u?
    `<button class="btn" data-k="all">${n===L.length?'Clear selection':'Select all ('+num(L.length)+')'}</button>
     ${opened?`<button class="btn" data-k="opened">Select opened links (${num(opened)})</button>`:''}
     <button class="btn pri" data-k="csv">${ic('download')}Download CSV ${n?'('+num(n)+' selected)':'(all '+num(L.length)+' shown)'}</button>
     ${isFounder()?`<button class="btn" data-k="plan"${n?'':' disabled'}>Set plan on ${n?num(n):''} selected</button>`:''}
     <button class="btn" data-k="design"${n?'':' disabled'}>Set design on ${n?num(n):''} selected</button>
     <button class="btn" data-k="made"${n?'':' disabled'}>Mark ${n?num(n):''} as made</button>`:
    `<button class="btn" data-k="all">${n===L.length?'Clear selection':'Select all'}</button>
     ${isFounder()?`<button class="btn" data-k="plan"${n?'':' disabled'}>Set plan on ${n?num(n):''} selected</button>`:''}
     <button class="btn" data-k="design"${n?'':' disabled'}>Set design on ${n?num(n):''} selected</button>
     <button class="btn" data-k="back"${n?'':' disabled'}>Move ${n?num(n):''} back to unused</button>`);
  const note=u?'These links exist in the system but are not marked as written to a card. "Opened" means someone opened the link (usually you, testing a chip). Write the links to chips, then mark them as made so they are never used twice.':t==='made'?'These links are already on physical cards and waiting for a customer. Do not write them to another card. When a customer claims one, it moves to Claimed cards (sold) by itself.':'These cards were claimed by customers. They moved here automatically.';
  $('stkList').innerHTML=L.length?`<div class="card"><div class="mut sm" style="margin-bottom:8px">${note}${L.length>=2000?' Showing the first 2,000.':''}</div>
    <div class="rows">${L.map(r=>{
      const pc=STK.plans&&STK.plans[r.uid]?` <span class="chip p" title="The buyer's account gets this plan when the card is claimed">${esc((PLANS.find(x=>x[0]===STK.plans[r.uid])||[0,STK.plans[r.uid]])[1])} card</span>`:'';
      const dz=STK.designs&&STK.designs[r.uid]?` <span class="chip" title="Card design">${esc(desName(STK.designs[r.uid]))}</span>`:'';
      const chips=t==='sold'?`<span class="chip g">Claimed</span> <span class="chip p">Linked</span>${r.disabled?' <span class="chip r">Blocked</span>':''}${dz}${pc}`
        :u?`${dz}${pc} <span class="chip y">Unused</span>${r.first_seen_at?` <span class="chip p" title="First opened ${esc(dstr((r.first_seen_at||'').slice(0,10)))}">Opened</span>`:''}`
        :`<span class="chip">In stock</span>${dz}${pc}${r.disabled?' <span class="chip r">Blocked</span>':''}`;
      const sub=t==='sold'?esc(r.owner_email||''):dstr((r.created_at||'').slice(0,10));
      return t==='sold'
        ?`<div class="rr" style="grid-template-columns:1fr auto auto"><div style="min-width:0"><code>${esc(r.uid)}</code> <span class="mut sm" style="overflow-wrap:anywhere">${sub}</span></div><span>${chips}</span><a class="btn sm" target="_blank" rel="noopener" href="${BASE}?card=${encodeURIComponent(r.uid)}&nt=1">Open</a></div>`
        :`<label class="rr" style="grid-template-columns:28px 1fr auto auto;cursor:pointer"><input type="checkbox" data-s="${esc(r.uid)}"${STK.sel.has(r.uid)?' checked':''} aria-label="Select ${esc(r.uid)}"><code style="justify-self:start">${esc(r.uid)}</code><span class="mut sm">${sub}</span><span>${chips}</span></label>`}).join('')}</div></div>`
    :`<div class="empty">${u?'No unused links. Use Generate cards to create more.':t==='made'?'No cards marked as made yet.':'No claimed cards yet.'}</div>`;
}
async function stkClick(e){
  const b=e.target.closest('button[data-k]');if(!b)return;const k=b.dataset.k,L=STK.rows;
  if(k==='all'){STK.sel.size===L.length?STK.sel.clear():L.forEach(r=>STK.sel.add(r.uid));drawStk();return}
  if(k==='opened'){L.filter(r=>r.first_seen_at).forEach(r=>STK.sel.add(r.uid));drawStk();return}
  const ids=STK.sel.size?[...STK.sel]:L.map(r=>r.uid);
  if(k==='plan'){
    if(!STK.sel.size)return;
    const o=modal(`<h2>Set the plan on ${num(ids.length)} card${ids.length>1?'s':''}</h2><p class="mut">When the buyer claims one of these cards, their Google account moves up to this plan for good. Cards that are already claimed are skipped.</p>
      <select id="cpPlan" style="width:100%">${PLANS.map(x=>`<option value="${x[0]}">${x[1]}</option>`).join('')}</select><div class="acts"><button class="btn" data-x="0">Cancel</button><button class="btn pri" data-x="1">Set plan</button></div>`);
    o.addEventListener('click',async ev=>{const x=ev.target.closest('[data-x]');if(!x)return;
      if(x.dataset.x==='1'){const pl=$('cpPlan').value;const r=await rpc('admin_set_card_plan',{p_uids:ids,p_plan:pl},null);o.remove();
        if(!r.error){toast(num(r.data.updated)+' card'+(r.data.updated===1?'':'s')+' set'+(r.data.skipped?' · '+num(r.data.skipped)+' skipped (already claimed)':''));STK.sel.clear();LOADERS.stock()}}else o.remove()});
    return;
  }
  if(k==='design'){
    if(!STK.sel.size)return;
    const o=modal(`<h2>Set the design on ${num(ids.length)} card${ids.length>1?'s':''}</h2><p class="mut">This is just a label so you and the owner can see which printed design the code is. Pick No design to clear it.</p>
      ${desSel('', 'id="cdDes" style="width:100%"')}<div class="acts"><button class="btn" data-x="0">Cancel</button><button class="btn pri" data-x="1">Set design</button></div>`);
    o.addEventListener('click',async ev=>{const x=ev.target.closest('[data-x]');if(!x)return;
      if(x.dataset.x==='1'){const d=$('cdDes').value;const r=await rpc('admin_set_card_design',{p_uids:ids,p_design:d},null);o.remove();
        if(!r.error){toast(num(r.data)+' card'+(r.data===1?'':'s')+' updated');STK.sel.clear();LOADERS.stock()}}else o.remove()});
    return;
  }
  if(k==='csv'){
    if(!ids.length)return;
    const csv=['serial,url'].concat(ids.map(s=>s+','+BASE+'?card='+s)).join('\n');
    download('lynq-unused-links-'+Date.now()+'.csv',csv);
    if(await confirmBox('Did you write these '+num(ids.length)+' links to cards?','If yes, mark them as made now. They will leave the unused list, so the same link is never written twice.','Yes, mark as made')){
      const r=await rpc('admin_set_stock',{p_uids:ids,p_stock:'made'},num(ids.length)+' marked as made');STK.sel.clear();if(!r.error)LOADERS.stock();
    }
    return;
  }
  if(k==='made'){
    if(!STK.sel.size)return;
    if(!await confirmBox('Mark '+num(ids.length)+' as made?','This says the links are already written to physical cards.','Mark as made'))return;
    await rpc('admin_set_stock',{p_uids:ids,p_stock:'made'},num(ids.length)+' marked as made');STK.sel.clear();LOADERS.stock();return;
  }
  if(k==='back'){
    if(!STK.sel.size)return;
    if(!await confirmBox('Move '+num(ids.length)+' back to unused?','Only do this if these links are NOT on a physical card.','Move back',true))return;
    const r=await rpc('admin_set_stock',{p_uids:ids,p_stock:'link'});if(!r.error)toast(num(r.data)+' moved back to unused');STK.sel.clear();LOADERS.stock();
  }
}

/* ---------- users ---------- */
let USERS=[];
LOADERS.users=async()=>{const p=$('p-users');if(!p.dataset.ready){p.dataset.ready=1;p.innerHTML=pageHead('Users','Everyone with a LYNQ profile')+`<input id="uq" placeholder="Filter by name, email or username" aria-label="Filter users" style="margin-bottom:14px"><div id="users" class="grid" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr))"></div>`;
  $('uq').addEventListener('input',drawUsers);
  $('users').addEventListener('change',async e=>{const s=e.target.closest('select[data-u],select[data-p]');if(!s)return;
    if(s.dataset.p){await rpc('admin_set_plan',{p_user:s.dataset.p,p_plan:s.value},'Plan updated');LOADERS.users();return}
    await rpc('admin_set_verified',{p_user:s.dataset.u,p_kind:s.value},'Badge updated');LOADERS.users()})}
  const{data,error}=await sb.rpc('admin_users');if(error||!data){$('users').innerHTML='<div class="empty">Could not load.</div>';return}USERS=data;drawUsers()};
function drawUsers(){
  const f=$('uq').value.trim().toLowerCase();
  const L=USERS.filter(u=>!f||[u.email,u.name,u.handle,u.ref_code].join(' ').toLowerCase().includes(f));
  $('users').innerHTML=L.length?L.map(u=>`<div class="card" style="margin:0"><div class="row sp" style="flex-wrap:wrap;gap:10px"><div style="min-width:0;flex:1 1 200px">${u.first_card?`<a href="${BASE}?card=${encodeURIComponent(u.first_card)}&nt=1" target="_blank" rel="noopener"><b>${esc(u.name||u.email)}</b></a>`:`<b>${esc(u.name||u.email)}</b>`}<div class="mut sm" style="overflow-wrap:anywhere">${esc(u.email)}${u.handle?' · @'+esc(u.handle):''}${u.ref_code?' · ref '+esc(u.ref_code):''} · ${u.cards} card${u.cards==1?'':'s'}</div></div>
  <div class="row" style="flex:0 0 auto;gap:6px">${planPick(u)}<select data-u="${esc(u.user_id)}" aria-label="Verified badge for ${esc(u.name||u.email)}" style="width:auto"><option value="">No badge</option>${['staff','student','company'].map(k=>`<option value="${k}"${u.verified===k?' selected':''}>${k[0].toUpperCase()+k.slice(1)} ✓</option>`).join('')}</select></div></div></div>`).join(''):'<div class="empty">No users.</div>';
}
const PLANS=[['student_pro','Basic'],['business','Business'],['premium','Premium']];
function planPick(u){
  const cur=u.plan||'student_pro',name=(PLANS.find(p=>p[0]===cur)||[0,cur])[1];
  return isFounder()?`<select data-p="${esc(u.user_id)}" aria-label="Plan for ${esc(u.name||u.email)}" style="width:auto">${PLANS.map(p=>`<option value="${p[0]}"${cur===p[0]?' selected':''}>${p[1]}</option>`).join('')}</select>`:`<span class="mut sm">${esc(name)}</span>`;
}

/* ---------- generate cards ---------- */
LOADERS.gen=()=>{const p=$('p-gen');if(p.dataset.ready)return;p.dataset.ready=1;
  p.innerHTML=pageHead('Generate cards','Creates new unclaimed cards with random serial numbers')+`<div class="card" style="max-width:520px"><div class="fld"><label for="n">How many cards?</label><input id="n" type="number" min="1" max="1000" value="100"></div><button class="btn pri" id="genGo" style="margin-top:12px">${ic('plus')}Generate</button></div><div id="genOut" style="margin-top:14px;max-width:520px"></div>`;
  $('genGo').onclick=async()=>{
    const n=Math.max(1,Math.min(1000,+$('n').value||1));$('genGo').disabled=true;
    const{data,error}=await sb.rpc('admin_generate_cards',{n});$('genGo').disabled=false;
    if(error||!data){$('genOut').innerHTML='<div class="note">Could not generate: '+esc(error&&error.message)+'</div>';return}
    const csv=['serial,url'].concat(data.map(s=>s+','+BASE+'?card='+s)).join('\n');
    $('genOut').innerHTML=`<div class="card"><b>${data.length} cards created.</b><div class="mut sm" style="margin:6px 0 12px">The CSV has the exact web address to write on each NFC chip. These links stay listed as unused in Inventory until you mark them as made, so you can always find them again.</div><button class="btn pri" id="csvBtn">${ic('download')}Download CSV</button></div>`;
    $('csvBtn').onclick=()=>download('lynq-cards-'+Date.now()+'.csv',csv);toast(data.length+' cards created');
  }};

/* ---------- activity log ---------- */
LOADERS.log=async()=>{const p=$('p-log');p.innerHTML=pageHead('Activity log','Who did what, and when')+'<div id="logList"></div>';
  let{data}=await sb.rpc('admin_log',{p_limit:150});
  if(SPLIT){const m=await sbMain.rpc('admin_log',{p_limit:150}); /* card actions are logged in the card database */
    data=(data||[]).concat(Array.isArray(m.data)?m.data:[]).sort((a,b)=>new Date(b.at)-new Date(a.at)).slice(0,150)}
  $('logList').innerHTML=data&&data.length?`<div class="card"><div class="rows">${data.map(r=>`<div class="rr" style="grid-template-columns:minmax(120px,1fr) 2fr 170px" data-cols><div class="b" data-l="Action">${esc(r.action)}</div><div class="mut sm" data-l="Who">${esc(r.staff_email||'')}${r.target?' · '+esc(r.target):''}${r.detail?' · '+esc(r.detail):''}</div><div class="mut sm" data-l="When">${new Date(r.at).toLocaleString()}</div></div>`).join('')}</div></div>`:'<div class="empty">No staff actions yet.</div>'};
