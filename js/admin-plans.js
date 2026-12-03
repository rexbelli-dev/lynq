/* js/admin-plans.js
   Plan requests: customers who pay the price difference by GCash and send a screenshot appear here.
   You check the payment in your GCash app, type the reference number yourself, then approve or reject.
   The typed reference number, amount and dates stay on the record even after you delete the screenshot or archive it.
   Founders and CEO only. Needs sql/25-plan-purchases.sql. */

let PLQ={tab:'pending',rows:[],arch:[],urls:{}};
async function refreshPlanBadge(){
  if(!isFounder())return;
  const{data}=await sb.rpc('admin_plan_request_count');
  if(typeof data==='number'){NEWPLAN=data;buildNav()}
}
const PL_NAME={student_pro:'Basic',business:'Business',premium:'Premium'};
const owes=r=>r.refund_requested&&!r.refund_done_at;
const plSt={pending:['Waiting for you','y'],approved:['Approved','g'],rejected:['Not approved','r'],cancelled:['Cancelled by customer','']};

LOADERS.plans=async()=>{
  const p=$('p-plans');
  if(!p.dataset.ready){p.dataset.ready=1;
    p.innerHTML=pageHead('Plan requests','Customers who upgrade from the app pay the price difference by GCash and attach a screenshot')+'<div id="plqBox"></div>';
    p.addEventListener('click',plqClick);
  }
  const[a,b]=await Promise.all([sb.rpc('admin_plan_requests',{p_archived:false}),sb.rpc('admin_plan_requests',{p_archived:true})]);
  if(a.error){$('plqBox').innerHTML='<div class="empty">Could not load. Run sql/25-plan-purchases.sql in the Supabase SQL Editor first.</div>';return}
  PLQ.rows=a.data||[];PLQ.arch=b.data||[];PLQ.urls={};
  NEWPLAN=PLQ.rows.filter(r=>r.status==='pending'||owes(r)).length;buildNav();
  drawPlq();
  /* screenshots are private: ask for a short-lived link for each one still stored */
  const all=PLQ.rows.concat(PLQ.arch).filter(r=>r.proof_path);
  await Promise.all(all.map(async r=>{const u=await sb.storage.from('plan-proofs').createSignedUrl(r.proof_path,3600);PLQ.urls[r.id]=u.data&&u.data.signedUrl}));
  drawPlq();
};

function plqCard(r){
  let st=plSt[r.status]||[r.status,''];const pend=r.status==='pending',owe=owes(r);
  if(r.status==='cancelled'&&r.refund_requested)st=r.refund_done_at?['Cancelled · refunded','g']:['Cancelled · refund requested','r'];
  const ORD3=['student_pro','business','premium'],same=r.status==='pending'&&ORD3.indexOf(r.now_plan)>=ORD3.indexOf(r.to_plan);
  const img=r.proof_path
    ?(PLQ.urls[r.id]?`<a href="${esc(PLQ.urls[r.id])}" target="_blank" rel="noopener"><img src="${esc(PLQ.urls[r.id])}" alt="Payment screenshot" style="max-width:100%;max-height:260px;border-radius:12px;border:1px solid #eadfe6;background:#fff"></a>`:'<div class="mut sm">Loading screenshot...</div>')
    :`<div class="mut sm">Screenshot deleted${r.proof_deleted_at?' on '+esc(ODT(r.proof_deleted_at)):''}. The reference number below is your proof.</div>`;
  return `<div class="card" style="margin:0 0 12px" data-id="${esc(r.id)}">
    <div class="row sp" style="gap:8px;flex-wrap:wrap"><div style="min-width:0"><b>${esc(r.ticket_no)}</b> <span class="chip ${st[1]}">${esc(st[0])}</span>${same?' <span class="chip p">Already on this plan or higher</span>':''}
      <div class="mut sm">${esc(ODT(r.created_at))}</div></div>
      <div style="text-align:right"><b style="font-size:18px">${peso(r.amount)}</b><div class="mut sm">${esc(PL_NAME[r.from_plan]||r.from_plan)} &rarr; ${esc(PL_NAME[r.to_plan]||r.to_plan)}</div></div></div>
    <div style="margin:8px 0;overflow-wrap:anywhere"><b>${esc(r.name||'(no name yet)')}</b> <span class="mut">${esc(r.email||'')}</span></div>
    ${r.user_note?`<div class="mut sm" style="margin-bottom:8px">Customer note: ${esc(r.user_note)}</div>`:''}
    <div style="margin:8px 0">${img}</div>
    ${pend?`<div class="mut sm" style="margin-bottom:6px">Check in your GCash app: ${peso(r.amount)} received, the time matches, and the sender matches the customer.</div>`:''}
    <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><label class="sm" for="ref-${esc(r.id)}"><b>GCash reference no.</b></label>
      <input id="ref-${esc(r.id)}" data-ref="${esc(r.id)}" value="${esc(r.ref_no||'')}" maxlength="40" placeholder="Type it from your GCash app" style="flex:1 1 180px;min-width:150px" inputmode="numeric" autocomplete="off">
      <button class="btn sm" data-save="${esc(r.id)}">Save</button></div>
    ${r.admin_note||r.reviewed_by?`<div class="mut sm" style="margin-top:8px">${r.reviewed_by?'Reviewed by '+esc(r.reviewed_by)+' · '+esc(ODT(r.reviewed_at)):''}${r.admin_note?' · Note to customer: '+esc(r.admin_note):''}</div>`:''}
    ${owe?`<div class="note" style="margin-top:10px;background:#fff3f0;border-radius:12px;padding:10px"><b>Refund owed: ${peso(r.amount)}.</b> The customer cancelled while the request was under review and their plan was never changed. Send ${peso(r.amount)} back by GCash, then type the refund reference and press Mark refund sent.
      <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><input data-rref="${esc(r.id)}" maxlength="40" placeholder="Refund GCash reference" style="flex:1 1 180px;min-width:150px" inputmode="numeric" autocomplete="off"><button class="btn pri sm" data-refund="${esc(r.id)}">Mark refund sent</button></div></div>`:''}
    ${r.refund_done_at?`<div class="mut sm" style="margin-top:8px">Refund sent ${esc(ODT(r.refund_done_at))} · reference ${esc(r.refund_ref||'')}</div>`:''}
    <div class="acts" style="margin-top:10px;justify-content:flex-start;flex-wrap:wrap">
      ${pend?`<button class="btn pri" data-ok="${esc(r.id)}">Approve</button><button class="btn dng" data-no="${esc(r.id)}">Reject</button>`
        :`${r.proof_path&&!owe?`<button class="btn dng sm" data-delimg="${esc(r.id)}">Delete screenshot</button>`:''}${owe?'':`<button class="btn sm" data-arch="${esc(r.id)}" data-v="${r.archived?0:1}">${r.archived?'Move back':'Archive'}</button>`}${!owe&&isCEO()?`<button class="btn dng sm" data-del="${esc(r.id)}">Delete request (CEO)</button>`:''}`}
    </div></div>`;
}
function drawPlq(){
  const pend=PLQ.rows.filter(r=>r.status==='pending'||owes(r)),done=PLQ.rows.filter(r=>r.status!=='pending'&&!owes(r));
  const tabs=[['pending','Waiting for you',pend.length],['done','Done',done.length],['arch','Archived',PLQ.arch.length]];
  const L=PLQ.tab==='pending'?pend:PLQ.tab==='done'?done:PLQ.arch;
  $('plqBox').innerHTML=`<div class="seg" id="plqSeg" style="margin-bottom:12px">${tabs.map(t=>`<button class="${PLQ.tab===t[0]?'on':''}" data-t="${t[0]}">${t[1]} (${t[2]})</button>`).join('')}</div>`
    +(L.length?L.map(plqCard).join(''):`<div class="empty">${PLQ.tab==='pending'?'No requests waiting.':PLQ.tab==='done'?'Nothing finished yet.':'Nothing archived.'}</div>`);
}
const plqRow=id=>PLQ.rows.concat(PLQ.arch).find(r=>r.id===id);
async function plqSaveRef(id){
  const el=document.querySelector(`[data-ref="${id}"]`),v=el?el.value.trim():'';
  const r=plqRow(id);if(r&&(r.ref_no||'')===v)return true;
  const res=await rpc('admin_plan_request_ref',{p_id:id,p_ref:v||null});
  if(res.error)return false;if(r)r.ref_no=v||null;return true;
}
/* Supabase only lets files be deleted through the Storage API: check first, remove the file, then confirm in the database */
async function plqRemoveFile(fn,id){
  const c=await rpc(fn,{p_id:id,p_confirm:false});if(c.error)return false;
  const path=c.data;
  if(path){
    const rm=await sb.storage.from('plan-proofs').remove([path]);
    if(rm.error||!(rm.data&&rm.data.length)){toast('Could not remove the picture. Run sql/27-plan-messages.sql first.',true);return false}
  }
  const f=await rpc(fn,{p_id:id,p_confirm:true});return !f.error;
}
async function plqClick(e){
  const seg=e.target.closest('#plqSeg button');if(seg){PLQ.tab=seg.dataset.t;drawPlq();return}
  let b=e.target.closest('[data-save]');
  if(b){if(await plqSaveRef(b.dataset.save)){toast('Reference number saved');}return}
  b=e.target.closest('[data-ok]');
  if(b){
    const id=b.dataset.ok;if(!await plqSaveRef(id))return;
    const r=plqRow(id);if(!r.ref_no){toast('Type the GCash reference number first',true);return}
    const o=modal(`<h2>Approve ${esc(r.ticket_no)}?</h2><p class="mut">${esc(r.email)} will be moved to <b>${esc(PL_NAME[r.to_plan])}</b> for good. Plans cannot be downgraded. Reference no. <b>${esc(r.ref_no)}</b>, ${peso(r.amount)}.</p>
      <label class="sm">Note to the customer (optional)</label><input id="apNote" maxlength="300" style="width:100%" placeholder="Thank you!"><div class="acts"><button class="btn" data-x="0">Cancel</button><button class="btn pri" data-x="1">Approve</button></div>`);
    o.addEventListener('click',async ev=>{const x=ev.target.closest('[data-x]');if(!x)return;
      if(x.dataset.x==='1'){const res=await rpc('admin_plan_request_review',{p_id:id,p_decision:'approve',p_note:$('apNote').value.trim()||null},'Approved. The customer was notified.');o.remove();if(!res.error)LOADERS.plans()}else o.remove()});
    return;
  }
  b=e.target.closest('[data-no]');
  if(b){
    const id=b.dataset.no,r=plqRow(id);
    const o=modal(`<h2>Reject ${esc(r.ticket_no)}?</h2><p class="mut">The customer sees your reason under their bell icon and can send a new request.</p>
      <label class="sm">Reason</label><input id="rjNote" maxlength="300" style="width:100%" placeholder="For example: the amount does not match"><div class="acts"><button class="btn" data-x="0">Cancel</button><button class="btn dng" data-x="1">Reject</button></div>`);
    o.addEventListener('click',async ev=>{const x=ev.target.closest('[data-x]');if(!x)return;
      if(x.dataset.x==='1'){await plqSaveRef(id);const res=await rpc('admin_plan_request_review',{p_id:id,p_decision:'reject',p_note:$('rjNote').value.trim()||null},'Rejected. The customer was notified.');o.remove();if(!res.error)LOADERS.plans()}else o.remove()});
    return;
  }
  b=e.target.closest('[data-delimg]');
  if(b){
    const id=b.dataset.delimg;if(!await plqSaveRef(id))return;
    const r=plqRow(id);
    if(!r.ref_no){toast('Type the GCash reference number first, so the proof is kept',true);return}
    if(!await confirmBox('Delete this screenshot?','The picture is removed for good. The reference number '+r.ref_no+', the amount and the dates stay on the record.','Delete screenshot',true))return;
    if(await plqRemoveFile('admin_plan_request_delete_proof',id))toast('Screenshot deleted');LOADERS.plans();return
  }
  b=e.target.closest('[data-refund]');
  if(b){const id=b.dataset.refund,v=(document.querySelector(`[data-rref="${id}"]`)||{}).value||'';
    const r=plqRow(id);if(!await confirmBox('Mark refund sent?','Only do this after you sent '+peso(r.amount)+' back to the customer by GCash. They get a message with the reference number.','Mark refund sent'))return;
    const res=await rpc('admin_plan_request_refund_done',{p_id:id,p_ref:v.trim()},'Refund recorded. The customer was notified.');if(!res.error)LOADERS.plans();return}
  b=e.target.closest('[data-del]');
  if(b){const r=plqRow(b.dataset.del);
    if(!await confirmBox('Delete '+r.ticket_no+' completely?','The record, its reference number and its screenshot are removed for good. Only do this if you do not need the proof any more. It is written to the activity log.','Delete request',true))return;
    if(await plqRemoveFile('admin_plan_request_delete',b.dataset.del))toast('Request deleted');LOADERS.plans();return}
  b=e.target.closest('[data-arch]');
  if(b){const res=await rpc('admin_plan_request_archive',{p_id:b.dataset.arch,p_archived:b.dataset.v==='1'},b.dataset.v==='1'?'Archived':'Moved back');if(!res.error)LOADERS.plans()}
}
