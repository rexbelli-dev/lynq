/* js/admin-reviews.js
   Reviews: make a private one-time review link for a customer, then approve the reviews that come back.
   Approved reviews appear on the landing page. Needs sql/13-reviews.sql. */

let REV={tab:'pending',rows:[],links:[],counts:{},fresh:null};
const reviewUrl=t=>LANDING+'/review?t='+t;
const starRow=n=>`<span style="color:#F5B301;letter-spacing:1px;font-size:17px" role="img" aria-label="${n} of 5 stars">${'★'.repeat(n)}<span style="color:#E3DDE1">${'★'.repeat(5-n)}</span></span>`;
async function refreshRevBadge(){
  const{data}=await sb.rpc('admin_review_counts');
  if(data){NEWREV=data.pending||0;buildNav()}
}
async function copyText(t){try{await navigator.clipboard.writeText(t);return true}catch(_e){return false}}

/* make a link (optionally tied to an order) and show it so it can be copied */
async function makeReviewLink(orderId,label){
  const r=await rpc('admin_review_link_create',{p_order:orderId||null,p_label:label||null},null);
  if(r.error||!r.data)return null;return reviewUrl(r.data.token);
}
async function showReviewLink(url){
  const copied=await copyText(url);
  const ov=modal(`<h2>Review link ready</h2><p class="mut sm" style="margin:0 0 10px">${copied?'Copied. ':''}Send this link to your customer. It works <b>one time</b> and expires in 30 days. Nobody else can find the review page.</p>
   <input id="rlU" readonly value="${esc(url)}" style="width:100%" aria-label="Review link"><div class="acts"><button class="btn" id="rlC">Copy link</button><button class="btn pri" id="rlD">Done</button></div>`);
  $('rlU').onfocus=e=>e.target.select();
  $('rlC').onclick=async()=>toast(await copyText(url)?'Copied':'Press and hold the link to copy',!1);
  $('rlD').onclick=()=>ov.close();
}

LOADERS.reviews=async()=>{
  const p=$('p-reviews');
  if(!p.dataset.ready){p.dataset.ready=1;
    p.innerHTML=pageHead('Reviews','Customers can only review with a private link that you send them',`<button class="btn pri" id="rvNew">${ic('plus')}New review link</button>`)+'<div id="rvBox"></div>';
    p.addEventListener('click',rvClick);$('rvNew').onclick=async()=>{const u=await makeReviewLink(null,null);if(u){await showReviewLink(u);LOADERS.reviews()}};
  }
  const[r,l,c]=await Promise.all([sb.rpc('admin_reviews',{p_status:null}),sb.rpc('admin_review_links'),sb.rpc('admin_review_counts')]);
  if(r.error){$('rvBox').innerHTML='<div class="empty">Could not load. Run sql/13-reviews.sql in the Supabase SQL Editor first.</div>';return}
  REV.rows=r.data||[];REV.links=l.data||[];REV.counts=c.data||{};NEWREV=REV.counts.pending||0;buildNav();drawRev();
};
function drawRev(){
  const n=s=>REV.rows.filter(x=>x.status===s).length,open=REV.links.filter(x=>x.state==='open').length;
  const approved=REV.rows.filter(x=>x.status==='approved'),avg=approved.length?(approved.reduce((a,b)=>a+b.rating,0)/approved.length).toFixed(1):'–';
  const tabs=[['pending','Waiting for you',n('pending')],['approved','On the website',n('approved')],['hidden','Hidden',n('hidden')],['links','Links',open]];
  let body='';
  if(REV.tab==='links'){
    body=REV.links.length?REV.links.map(l=>`<div class="card" style="margin:0 0 10px"><div class="row sp" style="gap:10px;flex-wrap:wrap"><div style="min-width:0"><b>${esc(l.label||'Review link')}</b> <span class="chip ${l.state==='open'?'g':l.state==='used'?'p':'r'}">${l.state==='open'?'Not used yet':l.state==='used'?'Used':'Expired'}</span>
      <div class="mut sm">${esc(ODT(l.created_at))}${l.created_by?' · '+esc(l.created_by):''}${l.state==='open'?' · expires '+esc(dstr(String(l.expires_at).slice(0,10))):''}</div></div>
      ${l.state==='open'?`<div class="row" style="gap:8px"><button class="btn sm" data-lcopy="${esc(l.token)}">Copy link</button><button class="btn sm dng" data-lrev="${l.id}">Cancel link</button></div>`:''}</div></div>`).join(''):'<div class="empty">No review links yet. Tap “New review link”, or use “Review link” inside an order.</div>';
  }else{
    const L=REV.rows.filter(x=>x.status===REV.tab);
    body=L.length?L.map(r=>`<div class="card" style="margin:0 0 10px"><div class="row sp" style="gap:10px;flex-wrap:wrap"><div>${starRow(r.rating)}${r.featured?' <span class="chip p">Pinned first</span>':''}</div><span class="mut sm">${esc(ODT(r.created_at))}</span></div>
      <div style="margin:8px 0;white-space:pre-line">${r.comment?esc(r.comment):'<span class="mut">(no comment)</span>'}</div>
      <div class="mut sm">${r.display_name?'Name shown: <b>'+esc(r.display_name)+'</b> (agreed to show it)':'Anonymous, shows as “LYNQ user”'}${r.order_no?' · order '+esc(r.order_no):''}${r.label&&!r.order_no?' · '+esc(r.label):''}</div>
      ${isFounder()?`<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">${r.status!=='approved'?`<button class="btn sm pri" data-rset="${r.id}" data-st="approved">Approve</button>`:`<button class="btn sm" data-rfeat="${r.id}" data-f="${r.featured?0:1}">${r.featured?'Unpin':'Pin first'}</button>`}${r.status!=='hidden'?`<button class="btn sm" data-rset="${r.id}" data-st="hidden">Hide</button>`:''}<button class="btn sm dng" data-rdel="${r.id}">${ic('trash')}Delete</button></div>`:'<div class="mut sm" style="margin-top:8px">Only founders can approve or hide reviews.</div>'}</div>`).join('')
      :`<div class="empty">${REV.tab==='pending'?'Nothing waiting. New reviews show up here for you to approve.':'Nothing here yet.'}</div>`;
  }
  $('rvBox').innerHTML=`<div class="grid kpis" style="margin-bottom:14px"><div class="kpi hi"><span>Average on the website</span><b>${avg}${approved.length?' ★':''}</b><small>${approved.length} approved review${approved.length===1?'':'s'}</small></div><div class="kpi"><span>Waiting for you</span><b>${n('pending')}</b></div></div>
   <div class="seg" style="margin-bottom:14px">${tabs.map(t=>`<button data-rtab="${t[0]}"${REV.tab===t[0]?' class="on"':''}>${t[1]}${t[2]?' '+t[2]:''}</button>`).join('')}</div>${body}`;
}
async function rvClick(e){
  const t=e.target.closest('[data-rtab]');if(t){REV.tab=t.dataset.rtab;drawRev();return}
  const s=e.target.closest('[data-rset]');if(s){const r=await rpc('admin_review_set',{p_id:s.dataset.rset,p_status:s.dataset.st,p_featured:null},s.dataset.st==='approved'?'Approved. It now shows on the website':'Hidden');if(!r.error)LOADERS.reviews();return}
  const f=e.target.closest('[data-rfeat]');if(f){const r=await rpc('admin_review_set',{p_id:f.dataset.rfeat,p_status:null,p_featured:f.dataset.f==='1'},'Saved');if(!r.error)LOADERS.reviews();return}
  const d=e.target.closest('[data-rdel]');if(d){if(!await confirmBox('Delete this review?','It is removed for good. Use Hide if you only want it off the website.','Delete',true))return;const r=await rpc('admin_review_delete',{p_id:d.dataset.rdel},'Deleted');if(!r.error)LOADERS.reviews();return}
  const c=e.target.closest('[data-lcopy]');if(c){toast(await copyText(reviewUrl(c.dataset.lcopy))?'Link copied':'Could not copy',false);return}
  const v=e.target.closest('[data-lrev]');if(v){if(!await confirmBox('Cancel this link?','The customer will no longer be able to use it.','Cancel link',true))return;const r=await rpc('admin_review_link_revoke',{p_id:v.dataset.lrev},'Link cancelled');if(!r.error)LOADERS.reviews()}
}
