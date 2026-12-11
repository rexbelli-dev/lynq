/* js/admin-orders.js
   Orders CRM: shop orders and staff-made orders, tracking numbers, emails to customers, insights and a customers list.
   Needs sql/8-orders.sql and sql/12-orders-crm.sql. */

let ORD={view:'orders',st:'',rows:[],counts:{},open:null,days:90,stats:null,cust:[],tpls:null,cat:null,cfg:null};
const OSTAT=[['new','New'],['paid','Paid'],['packed','Packed'],['shipped','Shipped'],['delivered','Delivered'],['cancelled','Cancelled']];
const SRC=[['shop','Online shop'],['walk-in','Walk-in'],['messenger','Messenger'],['facebook','Facebook'],['instagram','Instagram'],['referral','Referral'],['other','Other']];
const srcName=s=>(SRC.find(x=>x[0]===s)||[0,s||'Online shop'])[1];
const PAYM=['Cash','GCash','Bank transfer','Maya','Other'];
const COURIERS=['J&T Express','LBC','JRS Express','Flash Express','Lalamove','Grab Express','Hand delivery','Pick-up'];
const TPL_FOR={new:'received',paid:'paid',packed:'packed',shipped:'shipped',delivered:'delivered',cancelled:'cancelled'};
const ODT=d=>d?new Date(d).toLocaleString('en-PH',{dateStyle:'medium',timeStyle:'short'}):'';
const PHP=n=>'₱'+Number(n||0).toLocaleString('en-PH');
const ago=d=>{const m=Math.max(0,Math.round((Date.now()-new Date(d))/60000));return m<60?m+' min':m<1440?Math.round(m/60)+' h':Math.round(m/1440)+' d'};
const SHOPSET=[['price','Basic price per card (PHP)'],['plan_business_add','Business: extra on top of Basic (PHP). 94 = ₱341'],['plan_premium_add','Premium: extra on top of Basic (PHP). 190 = ₱437'],['custom_price','Customized card, Basic price (PHP)'],['ship_fee','Shipping outside Mindanao (PHP)'],['ship_half_qty','Cards for shipping discount'],['ship_half_pct','Shipping discount (%)'],['ship_free_qty','Cards for free shipping'],['custom_min','Minimum cards, customized'],['referral_off','Referral discount (PHP)'],['gcash_name','GCash account name'],['gcash_number','GCash number (optional)']];

async function refreshOrdBadge(){
  const{data}=await sb.rpc('admin_order_counts');
  if(data){NEWORD=data.new||0;buildNav()}
}

/* ---------- page shell ---------- */
LOADERS.orders=async()=>{const p=$('p-orders');
  if(!p.dataset.ready){p.dataset.ready=1;
    p.innerHTML=pageHead('Orders','Shop orders and orders you add yourself',`<button class="btn pri" id="ordNew">${ic('plus')}New order</button><button class="btn" id="ordCsv">${ic('download')}Export</button>${isFounder()?'<button class="btn" id="ordTpl">Email templates</button><button class="btn" id="ordSet">Shop settings</button>':''}`)+
    `<div id="ordSetBox"></div><div class="seg" id="ordView" style="margin-bottom:14px"></div><div id="ordBody"></div>`;
    p.addEventListener('click',ordClick);
    let t;p.addEventListener('input',e=>{if(e.target.id==='ordQ'){clearTimeout(t);t=setTimeout(loadOrders,300)}if(e.target.id==='custQ')drawCust()});
    p.addEventListener('change',e=>{if(e.target.id==='noPay')$('noRefW').hidden=e.target.value!=='GCash'});
    $('ordNew').onclick=()=>openNewOrder();$('ordCsv').onclick=exportOrders;
    if($('ordSet'))$('ordSet').onclick=openShopSet;if($('ordTpl'))$('ordTpl').onclick=openTemplates;
  }
  $('ordView').innerHTML=[['orders','Orders'],['insights','Insights'],['customers','Customers']].map(v=>`<button data-view="${v[0]}"${ORD.view===v[0]?' class="on"':''}>${v[1]}</button>`).join('');
  if(ORD.view==='insights')return loadInsights();
  if(ORD.view==='customers')return loadCustomers();
  $('ordBody').innerHTML=`<div class="row sp" style="margin-bottom:12px;flex-wrap:wrap"><div class="seg" id="ordSeg"></div><input id="ordQ" placeholder="Search order no, name, phone, tracking" aria-label="Search orders" style="max-width:280px"></div><div id="ordList"></div>`;
  loadOrders();
};
async function loadOrders(){
  const q=$('ordQ')?$('ordQ').value.trim():'';
  const[r,c]=await Promise.all([sb.rpc('admin_orders',{p_status:ORD.st||null,p_search:q,p_limit:200}),sb.rpc('admin_order_counts')]);
  if(!$('ordList'))return;
  if(r.error){$('ordList').innerHTML='<div class="empty">Could not load. Run sql/8-orders.sql and sql/12-orders-crm.sql in the Supabase SQL Editor first.</div>';return}
  ORD.rows=(r.data||[]).map(x=>x.o||x);ORD.counts=c.data||{};NEWORD=ORD.counts.new||0;buildNav();drawOrd();
}
function drawOrd(){
  if(!$('ordSeg'))return;
  const cn=ORD.counts,all=Object.values(cn).reduce((a,b)=>a+b,0);
  $('ordSeg').innerHTML=`<button data-s=""${ORD.st===''?' class="on"':''}>All ${all}</button>`+OSTAT.map(s=>`<button data-s="${s[0]}"${ORD.st===s[0]?' class="on"':''}>${s[1]}${cn[s[0]]?' '+cn[s[0]]:''}</button>`).join('');
  const nc=cn.cancelled||0;
  $('ordList').innerHTML=(ORD.st==='cancelled'&&isCEO()&&nc?`<div class="row sp" style="margin-bottom:10px"><span class="mut sm">Deleted orders cannot be brought back.</span><button class="btn sm dng" data-odelall="1">Delete all ${nc} cancelled</button></div>`:'')+(ORD.rows.length?ORD.rows.map(o=>ordCard(o)).join(''):'<div class="empty">No orders here yet. Tap “New order” to add one yourself.</div>');
  if(ORD.open)loadImgs(ORD.open);
}
const SCHIP={new:'y',paid:'g',packed:'p',shipped:'p',delivered:'g',cancelled:'r'};
function mailChip(m){return`<span class="chip ${m.status==='sent'?'g':m.status==='failed'?'r':'y'}" title="${esc(m.error||'')}">${m.status==='sent'?'Sent':m.status==='failed'?'Failed':'Sending'}</span>`}

/* ---------- one order ---------- */
function ordCard(o){
  const open=ORD.open===o.id,where=[o.city,o.province].filter(Boolean).join(', ');
  const unpaid=o.status==='new'&&Date.now()-new Date(o.created_at)>864e5;
  let h=`<div class="card" style="margin:0 0 10px"><div class="row sp" data-o="${o.id}" style="cursor:pointer;flex-wrap:nowrap;gap:10px"><div style="min-width:0"><b>${esc(o.order_no)}</b> <span class="chip ${SCHIP[o.status]||''}">${esc(o.status)}</span>${o.plan&&o.plan!=='student_pro'?` <span class="chip p">${o.plan==='premium'?'Premium':'Business'} plan</span>`:''}${unpaid?` <span class="chip r">Unpaid ${ago(o.created_at)}</span>`:''}${o.source&&o.source!=='shop'?` <span class="chip">${esc(srcName(o.source))}</span>`:''}${o.is_custom?' <span class="chip p">Custom</span>':''}${o.referral_code?' <span class="chip g">Referral</span>':''}${o.tracking_no?' <span class="chip p">Tracking</span>':''}
   <div class="mut sm">${esc(o.full_name||'')} · ${num(o.qty)} card${o.qty>1?'s':''}${where?' · '+esc(where):''}</div></div><div style="text-align:right;white-space:nowrap"><b>${PHP(o.total)}</b><div class="mut sm">${esc(ODT(o.created_at))}</div></div></div>`;
  if(open){
    const PN={student_pro:'Basic',business:'Business',premium:'Premium'};const items=(o.items||[]).map(i=>`${esc(i.name||i.id)}${i.plan?' ('+(PN[i.plan]||esc(i.plan))+')':''} ×${num(i.qty)}`).join(', ');
    const addr=[o.street,o.barangay,o.city,o.province,o.region,o.postal_code].filter(Boolean).join(', ');
    const tl=(o.events||[]).map(e=>({at:e.at,t:e.text,by:e.by})).concat([]).slice(0,8);
    h+=`<div style="margin-top:14px;display:grid;gap:14px">
     <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-mail="${o.id}">${ic('mail')}Email customer</button><button class="btn sm" data-edit="${o.id}">${ic('edit')}Edit details</button><button class="btn sm" data-label="${o.id}">${ic('download')}Print label</button><button class="btn sm" data-rvlink="${o.id}">${ic('chat')}Review link</button></div>
     <div><b>Items</b><div class="sm">${items}</div>${(()=>{const mx=o.plan_mix||(o.plan&&o.plan!=='student_pro'&&o.plan!=='mixed'?{[o.plan]:o.qty}:null);if(!mx||Object.keys(mx).every(k=>k==='student_pro'))return '';const nm={student_pro:'Basic',business:'Business',premium:'Premium'};
      return `<div class="sm" style="margin-top:4px"><b>Plans:</b> ${Object.keys(mx).map(k=>mx[k]+' × '+(nm[k]||k)).join(', ')}. Before shipping, set each plan on the matching cards in Inventory so the buyers' accounts upgrade when they claim them.</div>`})()}</div>
     <div><b>Price</b><div class="sm">Cards ${PHP(o.subtotal)} (${num(o.qty)} × ${PHP(o.unit_price)}) · Shipping ${PHP(o.shipping)}${o.shipping_discount?' − '+PHP(o.shipping_discount)+' discount':''}${o.referral_discount?' · Referral − '+PHP(o.referral_discount):''}${+o.manual_discount?' · Discount − '+PHP(o.manual_discount):''} · <b>Total ${PHP(o.total)}</b>${o.ship_zone==='davao'?' · Davao City':o.ship_zone==='mind'?' · Mindanao':o.ship_zone==='far'?' · Outside Mindanao':''}</div></div>
     <div><b>Customer</b><div class="sm">${esc(o.full_name||'')}${o.phone?' · <a href="tel:'+esc(o.phone)+'">'+esc(o.phone)+'</a>':''}${o.email?' · '+esc(o.email):' · <span class="mut">no email yet</span>'}</div></div>
     <div><b>Deliver to</b><div class="sm">${addr?esc(addr):'<span class="mut">No address</span>'}</div></div>
     ${o.referral_code?`<div><b>Referral</b><div class="sm">Code <code>${esc(o.referral_code)}</code> · Referred by ${o.referrer_email?esc(o.referrer_email):'<span data-ref="'+esc(o.referral_code)+'" class="mut">checking…</span>'}${o.referrer_card_uid?' · from card <code>'+esc(o.referrer_card_uid)+'</code>':''}<br>Code applied: ${esc(ODT(o.referral_applied_at))}<br>Order placed: ${esc(ODT(o.created_at))}</div></div>`:''}
     <div><b>Payment</b><div class="sm">${esc(o.payment_method||'GCash')}${o.payment_ref?' · reference '+esc(o.payment_ref):''}${o.paid_at?' · paid '+esc(ODT(o.paid_at)):''}</div>${o.proof_path?`<div id="img-p-${o.id}" class="mut sm">Loading screenshot…</div>`:''}</div>
     ${o.is_custom?`<div><b>Custom design</b><div class="sm">${esc(o.design_notes||'')}</div><div id="img-d-${o.id}" class="mut sm">Loading design…</div></div>`:''}
     <div><b>Tracking number</b> <span class="mut sm">(optional, goes into the “shipped” email)</span><div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px"><input id="trk-${o.id}" value="${esc(o.tracking_no||'')}" placeholder="Tracking number" style="flex:1;min-width:160px" aria-label="Tracking number"><input id="cr-${o.id}" list="courierList" value="${esc(o.courier||'')}" placeholder="Courier" style="flex:1;min-width:130px" aria-label="Courier"><button class="btn sm" data-trk="${o.id}">Save tracking</button></div></div>
     <label class="f"><span class="sm"><b>Your note</b> (only staff see this)</span><textarea id="note-${o.id}" rows="2" style="width:100%">${esc(o.admin_note||'')}</textarea></label>
     <div class="row" style="flex-wrap:wrap;gap:8px">${OSTAT.filter(s=>s[0]!==o.status).map(s=>`<button class="btn sm${s[0]==='cancelled'?' dng':''}" data-set="${s[0]}" data-id="${o.id}">Mark ${s[1].toLowerCase()}</button>`).join('')}<button class="btn sm" data-note="${o.id}">Save note</button>${o.status==='cancelled'&&isCEO()?`<button class="btn sm dng" data-odel="${o.id}">Delete order</button>`:''}</div>
     <div><b>History</b><div class="sm" style="display:grid;gap:4px;margin-top:4px">${tl.length?tl.map(e=>`<div><span class="mut">${esc(ODT(e.at))}</span> · ${esc(e.t)}${e.by?` <span class="mut">· ${esc(e.by)}</span>`:''}</div>`).join(''):'<span class="mut">No history yet.</span>'}${(o.emails||[]).map(m=>`<div><span class="mut">${esc(ODT(m.at))}</span> · Email “${esc(m.template)}” ${mailChip(m)}${m.error?` <span class="mut">${esc(m.error)}</span>`:''}</div>`).join('')}</div></div>
    </div>`;
  }
  return h+'</div>';
}
async function loadImgs(id){
  const o=ORD.rows.find(x=>x.id===id);if(!o)return;
  const put=async(path,el,label)=>{const box=$(el);if(!box)return;
    if(!path){box.textContent='No '+label;return}
    const r=await sb.storage.from('order-files').createSignedUrl(path,3600);
    box.innerHTML=r.data&&r.data.signedUrl?`<a href="${esc(r.data.signedUrl)}" target="_blank" rel="noopener"><img src="${esc(r.data.signedUrl)}" alt="${label}" style="max-width:260px;max-height:340px;border-radius:10px;border:1px solid var(--line)"></a><div class="mut sm">Tap to open full size</div>`:'Could not load the image.'};
  document.querySelectorAll('[data-ref]').forEach(async el=>{ /* who owns the referral code (card database) */
    if(el.dataset.done)return;el.dataset.done='1';
    const r=await sb.rpc('admin_referral_lookup',{p_code:el.dataset.ref});
    el.textContent=r.data&&r.data.found?(r.data.email||'a LYNQ member')+(r.data.card_uid?' (card '+r.data.card_uid+')':''):(r.error?'unknown (connect the card database)':'code not found');});
  put(o.proof_path,'img-p-'+id,'payment screenshot');if(o.is_custom)put(o.design_path,'img-d-'+id,'design');
}

/* ---------- clicks ---------- */
async function ordClick(e){
  const v=e.target.closest('button[data-view]');if(v){ORD.view=v.dataset.view;ORD.open=null;LOADERS.orders();return}
  const s=e.target.closest('button[data-s]');if(s){ORD.st=s.dataset.s;ORD.open=null;loadOrders();return}
  const od=e.target.closest('button[data-odel]');
  if(od){if(!await confirmBox('Delete this order?','It is removed for good, with its history and uploaded files. This cannot be undone.','Delete order',true))return;const r=await rpc('admin_order_delete',{p_id:od.dataset.odel},'Order deleted');if(!r.error){ORD.open=null;loadOrders()}return}
  if(e.target.closest('button[data-odelall]')){if(!await confirmBox('Delete all cancelled orders?','Every cancelled order is removed for good, with its history and uploaded files. This cannot be undone.','Delete all',true))return;const r=await rpc('admin_orders_delete_cancelled',{},'Cancelled orders deleted');if(!r.error){ORD.open=null;loadOrders()}return}
  const st=e.target.closest('button[data-set]');
  if(st){return setStatus(st.dataset.id,st.dataset.set)}
  const n=e.target.closest('button[data-note]');
  if(n){const id=n.dataset.note;await rpc('admin_order_set',{p_id:id,p_status:null,p_note:$('note-'+id).value},'Note saved');loadOrders();return}
  const t=e.target.closest('button[data-trk]');
  if(t){const id=t.dataset.trk;const r=await rpc('admin_order_set',{p_id:id,p_status:null,p_note:null,p_tracking:$('trk-'+id).value,p_courier:$('cr-'+id).value},'Tracking saved');if(!r.error)loadOrders();return}
  const m=e.target.closest('button[data-mail]');if(m)return openEmail(m.dataset.mail);
  const ed=e.target.closest('button[data-edit]');if(ed)return openEdit(ed.dataset.edit);
  const rl=e.target.closest('button[data-rvlink]');if(rl){const o=ORD.rows.find(x=>x.id===rl.dataset.rvlink);const u=await makeReviewLink(rl.dataset.rvlink,null);if(u)showReviewLink(u);return}
  const lb=e.target.closest('button[data-label]');if(lb)return printLabel(lb.dataset.label);
  const nc=e.target.closest('button[data-newfor]');if(nc){const c=ORD.cust[+nc.dataset.newfor];return openNewOrder({full_name:c.name,phone:c.phone,email:c.email,city:c.city})}
  const fl=e.target.closest('button[data-goto]');if(fl){ORD.view='orders';ORD.st=fl.dataset.goto;LOADERS.orders();return}
  const dy=e.target.closest('button[data-days]');if(dy){ORD.days=+dy.dataset.days;loadInsights();return}
  if(e.target.closest('a,textarea,input,button,select,label'))return;
  const r=e.target.closest('[data-o]');if(r){ORD.open=ORD.open===r.dataset.o?null:r.dataset.o;drawOrd()}
}
async function setStatus(id,status){
  const o=ORD.rows.find(x=>x.id===id);if(!o)return;
  if(status==='cancelled'&&!await confirmBox('Cancel this order?','You can email the customer about it in the next step.','Cancel order',true))return;
  const trk=$('trk-'+id)?$('trk-'+id).value:null,cr=$('cr-'+id)?$('cr-'+id).value:null;
  const args={p_id:id,p_status:status,p_note:null};
  if(status==='shipped'&&trk!==null&&(trk.trim()||cr.trim())){args.p_tracking=trk;args.p_courier=cr}
  const r=await rpc('admin_order_set',args,'Order marked '+status);if(r.error)return;
  await loadOrders();
  if(TPL_FOR[status]&&(o.email||'').trim())openEmail(id,TPL_FOR[status],true);
}

/* ---------- email to the customer, settled here (no Gmail) ---------- */
async function loadTpls(){if(!ORD.tpls){const r=await sb.rpc('admin_email_templates');ORD.tpls=r.data||[]}return ORD.tpls}
async function openEmail(id,tpl,afterStatus){
  const o=ORD.rows.find(x=>x.id===id);if(!o)return;
  const T=await loadTpls();if(!T.length)return toast('Email templates are missing. Run sql/12-orders-crm.sql',true);
  tpl=tpl||TPL_FOR[o.status]||'received';
  const mail=(o.email||'').trim();
  const ov=modal(`<h2>${afterStatus?'Tell the customer?':'Email customer'}</h2>
   ${mail?`<p class="mut sm" style="margin:0 0 10px">To <b>${esc(mail)}</b> · replies come to <b>${esc(ME.email)}</b> · signed as <b>${esc(ME.name||ME.email.split('@')[0])}</b></p>`:`<div class="note" style="margin-bottom:10px">This order has no email address. <button class="btn sm" id="emAdd">Add email</button></div>`}
   <div class="fld"><label for="emT">Ready-made email</label><select id="emT">${T.map(t=>`<option value="${t.key}"${t.key===tpl?' selected':''}>${esc(t.label)}</option>`).join('')}</select></div>
   <div class="fld" style="margin-top:10px"><label for="emN">Personal note (optional)</label><textarea id="emN" rows="2" maxlength="500" placeholder="Anything extra you want to add"></textarea></div>
   <div id="emPrev" style="margin-top:12px;padding:12px 14px;border:1px solid var(--line);border-radius:14px;background:#fff;max-height:240px;overflow:auto;font-size:13.5px;white-space:pre-wrap">Loading preview…</div>
   <div class="acts" style="flex-wrap:wrap"><button class="btn" id="emNo">${afterStatus?'Not now':'Close'}</button><button class="btn" id="emRv">Add review link</button><button class="btn" id="emCopy">Copy as message</button><button class="btn pri" id="emSend"${mail?'':' disabled'}>Send email</button></div>`);
  let last=null,tm;
  const prev=async()=>{const r=await sb.rpc('admin_email_preview',{p_order:id,p_template:$('emT').value,p_note:$('emN').value});
    if(!ov.isConnected)return;last=r.data;$('emPrev').innerHTML=r.data?`<b>${esc(r.data.subject)}</b>\n\n${esc(r.data.text)}`:esc(r.error?r.error.message:'Could not load the preview')};
  $('emT').onchange=prev;$('emN').oninput=()=>{clearTimeout(tm);tm=setTimeout(prev,300)};prev();
  $('emNo').onclick=()=>ov.close();
  $('emCopy').onclick=async()=>{if(!last)return;try{await navigator.clipboard.writeText(last.text);toast('Copied. Paste it into Messenger or SMS')}catch(_e){toast('Could not copy',true)}};
  $('emRv').onclick=async()=>{const b=$('emRv');b.disabled=true;const u=await makeReviewLink(id,null);b.disabled=false;if(!u)return;const n=$('emN');n.value=(n.value?n.value+'\n\n':'')+'We would love your feedback! Tap here to leave a quick review (the link works once): '+u;prev();toast('Review link added to the email')};
  if($('emAdd'))$('emAdd').onclick=()=>{ov.close();openEdit(id)};
  $('emSend').onclick=async()=>{const b=$('emSend');b.disabled=true;b.textContent='Sending…';
    const r=await rpc('admin_send_order_email',{p_order:id,p_template:$('emT').value,p_note:$('emN').value||null},null);
    if(r.error){b.disabled=false;b.textContent='Send email';return}
    toast('Email sent to '+mail);ov.close();loadOrders()};
}

/* ---------- edit customer details ---------- */
function openEdit(id){
  const o=ORD.rows.find(x=>x.id===id);if(!o)return;
  const f=(k,l,v,ph)=>`<div class="fld"><label for="ed_${k}">${l}</label><input id="ed_${k}" value="${esc(v||'')}" placeholder="${ph||''}"></div>`;
  const ov=modal(`<h2>Edit details</h2><div class="form">${f('full_name','Name',o.full_name==='Walk-in customer'?'':o.full_name)}${f('phone','Phone',o.phone)}${f('email','Email',o.email,'for status emails')}
   ${f('street','Street / house no.',o.street)}${f('barangay','Barangay',o.barangay)}${f('city','City',o.city)}${f('province','Province',o.province)}${f('postal_code','Postal code',o.postal_code)}
   <div class="fld"><label for="ed_pm">Paid by</label><select id="ed_pm">${PAYM.map(p=>`<option${p===o.payment_method?' selected':''}>${p}</option>`).join('')}</select></div>
   <div class="fld"><label for="ed_src">Where from</label><select id="ed_src">${SRC.map(s=>`<option value="${s[0]}"${s[0]===(o.source||'shop')?' selected':''}>${s[1]}</option>`).join('')}</select></div></div>
   <div class="acts"><button class="btn" id="edNo">Cancel</button><button class="btn pri" id="edOk">Save</button></div>`);
  $('edNo').onclick=()=>ov.close();
  $('edOk').onclick=async()=>{const g=k=>$('ed_'+k).value;
    const r=await rpc('admin_order_edit',{p_id:id,p:{full_name:g('full_name'),phone:g('phone'),email:g('email'),street:g('street'),barangay:g('barangay'),city:g('city'),province:g('province'),postal_code:g('postal_code'),payment_method:g('pm'),source:g('src')}},'Saved');
    if(r.error)return;ov.close();loadOrders()};
}

/* ---------- new order made by staff ---------- */
async function loadCatCfg(){
  if(!ORD.cat){const r=await sb.rpc('shop_catalog');ORD.cat=(Array.isArray(r.data)&&r.data.length?r.data:[1,2,3,4,5,6].map(i=>({id:'d'+i,name:'Design '+i,is_custom:false})).concat([{id:'custom',name:'Customized card',is_custom:true}]))}
  if(!ORD.cfg){const r=await sb.rpc('shop_config');ORD.cfg=r.data||{}}
}
async function openNewOrder(pre){
  pre=pre||{};await loadCatCfg();
  const price=+ORD.cfg.price||247,cprice=+ORD.cfg.custom_price||price;
  const opts=ORD.cat.map(c=>`<option value="${esc(c.id)}" data-n="${esc(c.name)}" data-c="${c.is_custom?1:0}">${esc(c.name)}</option>`).join('');
  const row=()=>`<div class="row noRow" style="gap:8px;margin-bottom:8px"><select class="noD" style="flex:1" aria-label="Design">${opts}</select><input class="noQ" type="number" min="1" value="1" style="width:80px" aria-label="Quantity"><button class="btn sm" type="button" data-rmrow aria-label="Remove">${ic('trash')}</button></div>`;
  const f=(k,l,v,ph,ty)=>`<div class="fld"><label for="no_${k}">${l}</label><input id="no_${k}" ${ty?`type="${ty}" `:''}value="${esc(v||'')}" placeholder="${ph||''}"></div>`;
  const ov=modal(`<h2>New order</h2><p class="mut sm" style="margin:0 0 12px">Every box is optional except the cards. Use this for cash, walk-in and Messenger orders so your numbers stay complete.</p>
   <div><b class="sm">Cards</b><div id="noRows" style="margin-top:6px">${row()}</div><button class="btn sm" type="button" id="noAddRow">${ic('plus')}Add another design</button></div>
   <div class="form" style="margin-top:14px">${f('unit','Price per card (₱)',price,'','number')}${f('ship','Shipping (₱)','0','','number')}${f('disc','Discount (₱)','0','','number')}
    <div class="fld"><label for="noPay">Paid by</label><select id="noPay">${PAYM.map(p=>`<option>${p}</option>`).join('')}</select></div>
    <div class="fld" id="noRefW" hidden><label for="no_ref">GCash reference (optional)</label><input id="no_ref"></div>
    <div class="fld"><label for="noSt">Status</label><select id="noSt"><option value="paid" selected>Paid</option><option value="new">New (not paid yet)</option><option value="packed">Packed</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option></select></div>
    <div class="fld"><label for="noSrc">Where from</label><select id="noSrc">${SRC.filter(s=>s[0]!=='shop').map(s=>`<option value="${s[0]}">${s[1]}</option>`).join('')}</select></div></div>
   <div class="mut sm" style="margin:10px 0 4px">Total: <b id="noTot" style="color:var(--ink);font-size:16px"></b></div>
   <b class="sm">Customer</b><div class="form" style="margin-top:6px">${f('name','Name',pre.full_name,'optional')}${f('phone','Phone',pre.phone,'optional')}${f('email','Email',pre.email,'optional, for status emails')}</div>
   <details style="margin-top:10px"><summary class="sm" style="cursor:pointer;font-weight:700">Delivery address (optional)</summary><div class="form" style="margin-top:8px">${f('street','Street / house no.')}${f('brgy','Barangay')}${f('city','City',pre.city)}${f('prov','Province')}${f('zip','Postal code')}</div></details>
   <div class="fld" style="margin-top:10px"><label for="no_note">Note (only staff see this)</label><textarea id="no_note" rows="2"></textarea></div>
   <div class="acts"><button class="btn" id="noNo">Cancel</button><button class="btn pri" id="noOk">Add order</button></div>`);
  const calc=()=>{let q=0,custom=false;ov.querySelectorAll('.noRow').forEach(r=>{const n=+r.querySelector('.noQ').value||0;q+=n;if(n&&r.querySelector('.noD').selectedOptions[0].dataset.c==='1')custom=true});
    const u=+$('no_unit').value||0,t=Math.max(0,q*u+(+$('no_ship').value||0)-(+$('no_disc').value||0));$('noTot').textContent=PHP(t)+' ('+q+' card'+(q===1?'':'s')+')';return{q,custom}};
  ov.addEventListener('input',calc);ov.addEventListener('change',e=>{
    if(e.target.id==='noPay')$('noRefW').hidden=e.target.value!=='GCash';
    if(e.target.classList.contains('noD')){const c=calc();$('no_unit').value=c.custom?cprice:price;calc()}
    if(e.target.id==='noPay'&&$('noSt').value==='new'&&e.target.value==='Cash')$('noSt').value='paid'});
  ov.addEventListener('click',e=>{
    if(e.target.closest('#noAddRow')){$('noRows').insertAdjacentHTML('beforeend',row());calc()}
    const rm=e.target.closest('[data-rmrow]');if(rm&&ov.querySelectorAll('.noRow').length>1){rm.closest('.noRow').remove();calc()}});
  calc();$('noNo').onclick=()=>ov.close();
  $('noOk').onclick=async()=>{
    const items=[];let custom=false;ov.querySelectorAll('.noRow').forEach(r=>{const s=r.querySelector('.noD').selectedOptions[0],q=+r.querySelector('.noQ').value||0;
      if(q>0){items.push({id:s.value,name:s.dataset.n,qty:q});if(s.dataset.c==='1')custom=true}});
    if(!items.length)return toast('Add at least one card',true);
    const g=k=>$('no_'+k).value.trim(),b=$('noOk');b.disabled=true;
    const r=await rpc('admin_create_order',{p:{items,is_custom:custom,unit_price:g('unit'),shipping:g('ship'),discount:g('disc'),payment_method:$('noPay').value,payment_ref:$('no_ref')?g('ref'):'',status:$('noSt').value,source:$('noSrc').value,
      full_name:g('name'),phone:g('phone'),email:g('email'),street:g('street'),barangay:g('brgy'),city:g('city'),province:g('prov'),postal_code:g('zip'),note:g('note')}},null);
    if(r.error){b.disabled=false;return}
    const no=(r.data&&r.data.order_no)||'';toast('Order '+no+' added');ov.close();ORD.view='orders';ORD.st='';ORD.open=r.data&&r.data.id;LOADERS.orders()};
}

/* ---------- ready-made email wording (founders) ---------- */
async function openTemplates(){
  ORD.tpls=null;const T=await loadTpls();
  const ov=modal(`<h2>Email templates</h2><p class="mut sm" style="margin:0 0 10px">The wording of the ready-made emails. You can use: <code>{name}</code> <code>{order_no}</code> <code>{items}</code> <code>{total}</code> <code>{address}</code> <code>{tracking_block}</code> <code>{note_block}</code> <code>{staff_name}</code></p>
   ${T.map(t=>`<details style="margin-bottom:8px"><summary style="cursor:pointer;font-weight:700">${esc(t.label)}</summary><div class="fld" style="margin-top:8px"><label>Subject</label><input data-tk="${t.key}" data-f="subject" value="${esc(t.subject)}"></div><div class="fld" style="margin-top:8px"><label>Message</label><textarea data-tk="${t.key}" data-f="body" rows="9">${esc(t.body)}</textarea></div><div class="row" style="margin-top:8px"><button class="btn sm pri" data-tsave="${t.key}">Save this email</button></div></details>`).join('')}
   <div class="acts"><button class="btn pri" id="tpDone">Done</button></div>`);
  $('tpDone').onclick=()=>ov.close();
  ov.addEventListener('click',async e=>{const b=e.target.closest('[data-tsave]');if(!b)return;const k=b.dataset.tsave;
    const sub=ov.querySelector(`[data-tk="${k}"][data-f="subject"]`).value,body=ov.querySelector(`[data-tk="${k}"][data-f="body"]`).value;
    const r=await rpc('admin_email_template_save',{p_key:k,p_subject:sub,p_body:body},'Saved');if(!r.error)ORD.tpls=null});
}

/* ---------- print a parcel label ---------- */
function printLabel(id){
  const o=ORD.rows.find(x=>x.id===id);if(!o)return;
  const w=window.open('','_blank','width=460,height=640');if(!w)return toast('Please allow pop-ups to print the label',true);
  const addr=[o.street,o.barangay,o.city,o.province,o.postal_code].filter(Boolean).map(esc).join('<br>');
  const items=(o.items||[]).map(i=>esc(i.name||i.id)+' ×'+num(i.qty)).join(', ');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(o.order_no)}</title><style>body{font-family:Arial,sans-serif;margin:14px}.l{border:2px solid #000;border-radius:6px;padding:16px;width:380px}.s{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#555}.b{font-size:22px;font-weight:700;margin:2px 0 6px}hr{border:0;border-top:1px dashed #000;margin:12px 0}.no{font-size:20px;font-weight:800}</style></head><body><div class="l"><div class="s">From</div><div><b>LYNQ</b> · Davao City, Philippines</div><hr><div class="s">Deliver to</div><div class="b">${esc(o.full_name||'')}</div><div>${esc(o.phone||'')}</div><div style="margin-top:6px;font-size:16px">${addr||'(no address)'}</div><hr><div class="no">${esc(o.order_no)}</div><div>${items}</div>${o.tracking_no?`<div style="margin-top:6px">Tracking: <b>${esc(o.tracking_no)}</b>${o.courier?' ('+esc(o.courier)+')':''}</div>`:''}</div><script>onload=function(){print()}<\/script></body></html>`);
  w.document.close();
}

/* ---------- export ---------- */
function exportOrders(){
  const R=ORD.rows;if(!R.length)return toast('Open the Orders tab first, there is nothing to export yet',true);
  download('lynq-orders.csv',toCSV(['Order','Date','Status','Where from','Paid by','Customer','Phone','Email','Items','Cards','Cards total','Shipping','Discounts','Total','Tracking','Courier','City','Province'],
    R.map(o=>[o.order_no,String(o.created_at).slice(0,10),o.status,srcName(o.source),o.payment_method,o.full_name,o.phone,o.email,(o.items||[]).map(i=>(i.name||i.id)+' x'+i.qty).join('; '),o.qty,o.subtotal,o.shipping,(+o.shipping_discount||0)+(+o.referral_discount||0)+(+o.manual_discount||0),o.total,o.tracking_no,o.courier,o.city,o.province])));
}

/* ---------- insights ---------- */
async function loadInsights(){
  $('ordBody').innerHTML='<div class="empty">Loading…</div>';
  const{data,error}=await sb.rpc('admin_order_stats',{p_days:ORD.days});
  if(error||!data){$('ordBody').innerHTML='<div class="empty">Could not load. Run sql/12-orders-crm.sql first.</div>';return}
  const S=data,T=S.totals,Q=S.queue,best=(S.by_design||[])[0];
  const todo=[];
  if(Q.unpaid_old)todo.push(['new',`${Q.unpaid_old} order${Q.unpaid_old>1?'s':''} unpaid for over a day`,'Send a payment reminder']);
  if(Q.to_pack)todo.push(['paid',`${Q.to_pack} paid order${Q.to_pack>1?'s':''} waiting to be packed`,'Pack them']);
  if(Q.to_ship)todo.push(['packed',`${Q.to_ship} packed order${Q.to_ship>1?'s':''} waiting to ship`,'Ship and add tracking']);
  $('ordBody').innerHTML=`<div class="seg" style="margin-bottom:14px">${[30,90,365].map(d=>`<button data-days="${d}"${ORD.days===d?' class="on"':''}>${d===365?'1 year':d+' days'}</button>`).join('')}</div>
   ${todo.length?`<div class="card" style="margin-bottom:14px"><h3>Needs your attention</h3>${todo.map(t=>`<div class="row sp" style="padding:8px 0;border-bottom:1px solid var(--line)"><span><b>${esc(t[1])}</b><span class="mut sm"> · ${esc(t[2])}</span></span><button class="btn sm" data-goto="${t[0]}">Open</button></div>`).join('')}</div>`:''}
   <div class="grid kpis"><div class="kpi hi"><span>Money collected</span><b>${peso(T.collected)}</b><small>${num(T.orders)} orders · ${num(T.units)} cards</small></div>
    <div class="kpi"><span>Waiting for payment</span><b>${peso(T.pending)}</b><small>${num(Q.new_today+Q.unpaid_old)} unpaid orders</small></div>
    <div class="kpi"><span>Average order</span><b>${peso(T.avg_order)}</b></div>
    <div class="kpi"><span>Repeat customers</span><b>${num(S.repeat_customers)}</b><small>${num(T.referral_orders)} orders used a referral</small></div></div>
   <div class="grid two" style="align-items:start">
    <div class="card"><h3>Most purchased designs ${best?`<span class="chip p">${esc(best.name)} leads</span>`:''}</h3>${hbars((S.by_design||[]).map(d=>({k:d.name,n:d.qty})),n=>num(n)+' cards','#D6248F')}<div class="mut sm" style="margin-top:8px">Counts cards in orders that are not cancelled, including orders you added yourself.</div></div>
    <div class="card"><h3>Where orders come from</h3>${donut((S.by_source||[]).map((s,i)=>({k:srcName(s.source),n:s.n,c:['#D6248F','#2A1830','#F08AC8','#8A6A95','#C7B8CC','#5C3A66','#E7D5EC'][i%7]})))}</div></div>
   <div class="card" style="margin-top:14px"><h3>Sales per day <span class="chip p">${peso(T.collected+T.pending)}</span></h3>${areaChart((S.by_day||[]).map(d=>({day:d.day,n:+d.revenue})),{label:'Sales per day'})}</div>`;
}

/* ---------- customers ---------- */
async function loadCustomers(){
  $('ordBody').innerHTML='<div class="empty">Loading…</div>';
  const{data,error}=await sb.rpc('admin_customers');
  if(error){$('ordBody').innerHTML='<div class="empty">Could not load. Run sql/12-orders-crm.sql first.</div>';return}
  ORD.cust=data||[];
  $('ordBody').innerHTML=`<div class="row sp" style="margin-bottom:12px;flex-wrap:wrap"><div class="mut sm">${num(ORD.cust.length)} customers · people with 2 or more orders are marked Repeat</div><input id="custQ" placeholder="Search name, phone, email" aria-label="Search customers" style="max-width:280px"></div><div id="custList"></div>`;
  drawCust();
}
function drawCust(){
  const q=($('custQ')?$('custQ').value:'').toLowerCase().trim();
  const L=ORD.cust.map((c,i)=>({c,i})).filter(({c})=>!q||[c.name,c.phone,c.email,c.city].join(' ').toLowerCase().includes(q));
  $('custList').innerHTML=L.length?L.map(({c,i})=>`<div class="card" style="margin:0 0 10px"><div class="row sp" style="gap:10px;flex-wrap:wrap"><div style="min-width:0"><b>${esc(c.name||'Customer')}</b>${c.orders>1?' <span class="chip g">Repeat</span>':''}
     <div class="mut sm" style="overflow-wrap:anywhere">${[c.phone,c.email,c.city].filter(Boolean).map(esc).join(' · ')||'No contact details'}</div></div>
     <div style="text-align:right"><b>${PHP(c.spent)}</b><div class="mut sm">${num(c.orders)} order${c.orders>1?'s':''} · ${num(c.cards)} cards · last ${esc(dstr(String(c.last_order).slice(0,10)))}</div></div></div>
     <div class="row" style="margin-top:8px"><button class="btn sm" data-newfor="${i}">${ic('plus')}New order</button></div></div>`).join(''):'<div class="empty">No customers yet.</div>';
}

async function openShopSet(){
  const b=$('ordSetBox');if(b.innerHTML){b.innerHTML='';return}
  const{data,error}=await sb.rpc('admin_shop_settings',{p_set:null});
  if(error||!data){toast('Could not load settings',true);return}
  b.innerHTML=`<div class="card" style="margin-bottom:14px"><b>Shop settings</b><div class="mut sm" style="margin:4px 0 12px">Changes apply to new orders straight away. Mindanao always has free shipping.</div>
   <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">${SHOPSET.filter(k=>isCEO()||!/^gcash_/.test(k[0])).map(k=>`<label class="f"><span class="sm">${k[1]}</span><input data-k="${k[0]}" value="${esc(data[k[0]]??'')}"></label>`).join('')}</div>
   <div class="row" style="margin-top:12px"><button class="btn pri" id="setSave">Save settings</button></div></div>`;
  $('setSave').onclick=async()=>{const o={};b.querySelectorAll('input[data-k]').forEach(i=>o[i.dataset.k]=i.value.trim());
    await rpc('admin_shop_settings',{p_set:o},'Settings saved');b.innerHTML=''};
}
