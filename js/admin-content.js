/* js/admin-content.js
   Announcements (shown under the bell for signed-in users) and Shop designs + GCash QR.
   Founders and CEOs can do everything here, except the GCash QR / account, which only a CEO can change. */

const LANDING='https://lynq.ph';
const pubUrl=(bucket,p)=>!p?'':(/^\//.test(p)?LANDING+p:sb.storage.from(bucket).getPublicUrl(p).data.publicUrl);
function shrinkImg(file,max,type,alpha){
  return new Promise((res,rej)=>{
    const img=new Image(),u=URL.createObjectURL(file);
    img.onload=()=>{const s=Math.min(1,max/Math.max(img.width,img.height)),w=Math.round(img.width*s),h=Math.round(img.height*s);
      const cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d');if(!alpha){x.fillStyle='#fff';x.fillRect(0,0,w,h)}x.drawImage(img,0,0,w,h);
      cv.toBlob(b=>{URL.revokeObjectURL(u);b?res(b):rej(new Error('Could not read that picture.'))},type,.88)};
    img.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('Could not read that picture.'))};img.src=u;
  });
}
async function putImg(bucket,folder,file,max,type,alpha){
  const blob=await shrinkImg(file,max,type||'image/jpeg',alpha),ext=type==='image/png'?'png':'jpg';
  const path=`${folder}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;
  const{error}=await sb.storage.from(bucket).upload(path,blob,{contentType:blob.type});
  if(error)throw new Error(error.message||'Upload failed');
  return path;
}
const dropImg=(bucket,p)=>{if(p&&!/^\//.test(p))sb.storage.from(bucket).remove([p]).catch(()=>{})};

/* ================= ANNOUNCEMENTS ================= */
let ANN=[];
LOADERS.ann=loadAnn;
async function loadAnn(){
  const p=$('p-ann');
  p.innerHTML=pageHead('Announcements','Shown under the bell icon for people who are signed in','<button class="btn pri" id="annNew">'+ic('plus')+'New announcement</button>')+'<div id="annForm"></div><div id="annList"><div class="empty">Loading…</div></div>';
  const{data,error}=await sb.rpc('admin_announcements');
  if(error){$('annList').innerHTML='<div class="empty">Could not load. Did you run sql/11-announcements-catalog.sql?</div>';return}
  ANN=data||[];drawAnn();
}
function drawAnn(){
  $('annList').innerHTML=ANN.length?ANN.map(a=>`<div class="card annrow" style="margin-bottom:12px;display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap">
    ${a.image_path?`<img src="${esc(pubUrl('announcements',a.image_path))}" alt="" style="width:110px;height:110px;object-fit:cover;border-radius:16px;flex:none">`:''}
    <div style="flex:1;min-width:200px"><div class="row" style="gap:8px;flex-wrap:wrap"><b style="font-size:16px">${esc(a.title)}</b><span class="chip ${a.active?'g':''}">${a.active?'Live':'Hidden'}</span></div>
      <div class="mut sm" style="margin:2px 0 6px">${new Date(a.created_at).toLocaleString('en-PH')}${a.created_by?' · '+esc(a.created_by):''}</div>
      <div style="white-space:pre-line">${esc(a.body||'')}</div>
      ${a.link_url?`<div class="sm" style="margin-top:6px">Button “${esc(a.link_label||'Open')}” goes to <a href="${esc(a.link_url)}" target="_blank" rel="noopener">${esc(a.link_url)}</a></div>`:''}
      <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sm" data-aedit="${a.id}">${ic('edit')}Edit</button><button class="btn sm" data-atog="${a.id}">${a.active?'Hide':'Show again'}</button><button class="btn sm dng" data-adel="${a.id}">${ic('trash')}Delete</button></div></div></div>`).join(''):'<div class="empty">No announcements yet. Tap “New announcement”.</div>';
}
let annImg={path:null,file:null};
function annForm(a){
  a=a||{};annImg={path:a.image_path||null,file:null};
  $('annForm').innerHTML=`<div class="card" style="margin-bottom:16px"><h3>${a.id?'Edit announcement':'New announcement'}</h3>
   <div class="form"><div class="fld" style="grid-column:1/-1"><label for="aT">Title</label><input id="aT" maxlength="120" value="${esc(a.title||'')}" placeholder="e.g. New card designs are here"></div>
   <div class="fld" style="grid-column:1/-1"><label for="aB">Message</label><textarea id="aB" rows="4" maxlength="1000" placeholder="What do you want to tell everyone?">${esc(a.body||'')}</textarea></div>
   <div class="fld"><label for="aL">Link (optional)</label><input id="aL" inputmode="url" autocapitalize="off" value="${esc(a.link_url||'')}" placeholder="https://www.instagram.com/p/…"></div>
   <div class="fld"><label for="aLL">Button name</label><input id="aLL" maxlength="30" value="${esc(a.link_label||'')}" placeholder="Check Instagram post"></div>
   <div class="fld" style="grid-column:1/-1"><label>Photo (optional)</label><div class="row" style="gap:12px;flex-wrap:wrap"><img id="aPrev" alt="" style="width:96px;height:96px;object-fit:cover;border-radius:14px;${a.image_path?'':'display:none'}" ${a.image_path?`src="${esc(pubUrl('announcements',a.image_path))}"`:''}>
     <label class="btn sm" style="cursor:pointer">Choose photo<input id="aF" type="file" accept="image/*" hidden></label><button class="btn sm" id="aRm" type="button" ${a.image_path?'':'style="display:none"'}>Remove photo</button></div></div></div>
   <div class="row" style="gap:8px;margin-top:14px"><button class="btn pri" id="aSave" data-id="${a.id||''}">${a.id?'Save changes':'Post announcement'}</button><button class="btn" id="aCancel">Cancel</button></div>
   <div class="mut sm" style="margin-top:8px">Everyone who is signed in sees it under the bell. The link must start with https://</div></div>`;
  $('aF').onchange=e=>{const f=e.target.files[0];if(!f)return;if(f.size>15*1024*1024){toast('That photo is too large (max 15 MB)',true);e.target.value='';return}
    annImg.file=f;$('aPrev').src=URL.createObjectURL(f);$('aPrev').style.display='';$('aRm').style.display=''};
  $('aRm').onclick=()=>{annImg={path:null,file:null};$('aPrev').style.display='none';$('aRm').style.display='none';$('aF').value=''};
  $('aCancel').onclick=()=>$('annForm').innerHTML='';
  $('aSave').onclick=saveAnn;$('aT').focus();$('annForm').scrollIntoView({behavior:'smooth',block:'start'});
}
async function saveAnn(){
  const b=$('aSave'),id=b.dataset.id,title=$('aT').value.trim(),link=$('aL').value.trim();
  if(!title)return toast('Please write a title',true);
  if(link&&!/^https?:\/\/\S+$/i.test(link))return toast('The link must start with https://',true);
  b.disabled=true;
  try{
    const old=id?(ANN.find(x=>x.id===id)||{}).image_path:null;let path=annImg.path;
    if(annImg.file)path=await putImg('announcements','pics',annImg.file,1400);
    const r=await rpc('admin_announcement_save',{p:{id:id||null,title,body:$('aB').value,image_path:path,link_url:link,link_label:$('aLL').value.trim(),active:id?undefined:true}},id?'Saved':'Announcement posted');
    if(r.error){b.disabled=false;return}
    if(old&&old!==path)dropImg('announcements',old);
    loadAnn();
  }catch(e){toast(e.message||'Could not save',true);b.disabled=false}
}
document.addEventListener('click',async e=>{
  if(!$('p-ann')||$('p-ann').classList.contains('hide'))return;
  if(e.target.closest('#annNew'))return annForm();
  const ed=e.target.closest('[data-aedit]');if(ed)return annForm(ANN.find(x=>x.id===ed.dataset.aedit));
  const tg=e.target.closest('[data-atog]');
  if(tg){const a=ANN.find(x=>x.id===tg.dataset.atog);const r=await rpc('admin_announcement_save',{p:{...a,active:!a.active}},a.active?'Hidden from the bell':'Showing again');if(!r.error)loadAnn();return}
  const dl=e.target.closest('[data-adel]');
  if(dl){if(!await confirmBox('Delete this announcement?','It disappears for everyone. This cannot be undone.','Delete',true))return;
    const a=ANN.find(x=>x.id===dl.dataset.adel),r=await rpc('admin_announcement_delete',{p_id:dl.dataset.adel},'Deleted');if(!r.error){dropImg('announcements',a&&a.image_path);loadAnn()}}
});

/* ================= SHOP DESIGNS + GCASH ================= */
let CAT=[],SHCFG={};
LOADERS.catalog=loadCatalogPage;
async function loadCatalogPage(){
  const p=$('p-catalog');
  p.innerHTML=pageHead('Shop designs','What customers see on lynq.ph/shop','<button class="btn pri" id="pdNew">'+ic('plus')+'New design</button>')+'<div id="pdForm"></div><div id="pdList"><div class="empty">Loading…</div></div><div id="gcBox"></div>';
  const[c,s]=await Promise.all([sb.rpc('admin_shop_catalog'),sb.rpc('admin_shop_settings',{p_set:null})]);
  if(c.error){$('pdList').innerHTML='<div class="empty">Could not load. Did you run sql/11-announcements-catalog.sql?</div>';return}
  CAT=c.data||[];SHCFG=s.data||{};drawCatalog();drawGcash();
}
function drawCatalog(){
  $('pdList').innerHTML=`<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">${CAT.map(d=>`<div class="card" style="margin:0;padding:0;overflow:hidden;${d.active?'':'opacity:.6'}">
    <div style="aspect-ratio:16/10;background:#f1ecf2">${d.image_path?`<img src="${esc(pubUrl('shop-media',d.image_path))}" alt="" style="width:100%;height:100%;object-fit:cover;display:block">`:''}</div>
    <div style="padding:14px"><div class="row" style="gap:6px;flex-wrap:wrap"><b>${esc(d.name)}</b>${d.is_custom?'<span class="chip p">Customized tile</span>':''}${d.active?'':'<span class="chip">Archived</span>'}</div>
      <div class="mut sm" style="margin:4px 0 10px;min-height:32px">${esc(d.description||'')}</div>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" data-pedit="${d.id}">${ic('edit')}Edit</button>${d.is_custom?'':`<button class="btn sm" data-ptog="${d.id}">${d.active?'Archive':'Unarchive'}</button><button class="btn sm dng" data-pdel="${d.id}" aria-label="Delete" title="Delete (blocked while cards use it)">${ic('trash')}</button>`}</div></div></div>`).join('')}</div>
    <div class="mut sm" style="margin-top:10px">Designs show in order of the “Order” number (small first). The customized tile always stays last. The price is set in Orders &gt; Shop settings.</div>`;
}
let pdImg={path:null,file:null};
function pdForm(d){
  d=d||{};pdImg={path:d.image_path||null,file:null};
  $('pdForm').innerHTML=`<div class="card" style="margin-bottom:16px"><h3>${d.id?'Edit design':'New design'}</h3>
   <div class="form"><div class="fld"><label for="pN">Name</label><input id="pN" maxlength="60" value="${esc(d.name||'')}" placeholder="e.g. Davao Eagle"></div>
   <div class="fld"><label for="pS">Order</label><input id="pS" type="number" value="${d.sort??50}"></div>
   <div class="fld" style="grid-column:1/-1"><label for="pD">Short description</label><textarea id="pD" rows="2" maxlength="300">${esc(d.description||'')}</textarea></div>
   <div class="fld" style="grid-column:1/-1"><label>Picture (a wide card photo works best)</label><div class="row" style="gap:12px;flex-wrap:wrap"><img id="pPrev" alt="" style="width:140px;height:88px;object-fit:cover;border-radius:12px;${d.image_path?'':'display:none'}" ${d.image_path?`src="${esc(pubUrl('shop-media',d.image_path))}"`:''}>
     <label class="btn sm" style="cursor:pointer">Choose picture<input id="pF" type="file" accept="image/*" hidden></label></div></div></div>
   <div class="row" style="gap:8px;margin-top:14px"><button class="btn pri" id="pSave" data-id="${d.id||''}">${d.id?'Save changes':'Add design'}</button><button class="btn" id="pCancel">Cancel</button></div></div>`;
  $('pF').onchange=e=>{const f=e.target.files[0];if(!f)return;if(f.size>15*1024*1024){toast('That picture is too large (max 15 MB)',true);e.target.value='';return}
    pdImg.file=f;$('pPrev').src=URL.createObjectURL(f);$('pPrev').style.display=''};
  $('pCancel').onclick=()=>$('pdForm').innerHTML='';$('pSave').onclick=savePd;$('pN').focus();$('pdForm').scrollIntoView({behavior:'smooth',block:'start'});
}
async function savePd(){
  const b=$('pSave'),id=b.dataset.id,name=$('pN').value.trim();
  if(!name)return toast('Please give the design a name',true);
  b.disabled=true;
  try{
    const cur=id?CAT.find(x=>x.id===id):null,old=cur&&cur.image_path;let path=pdImg.path;
    if(pdImg.file)path=await putImg('shop-media','designs',pdImg.file,1400);
    const r=await rpc('admin_product_save',{p:{id:id||null,name,description:$('pD').value,image_path:path,sort:$('pS').value,active:cur?cur.active:true}},id?'Saved':'Design added');
    if(r.error){b.disabled=false;return}
    if(old&&old!==path)dropImg('shop-media',old);
    loadCatalogPage();
  }catch(e){toast(e.message||'Could not save',true);b.disabled=false}
}
function drawGcash(){
  const ceo=isCEO(),qr=pubUrl('shop-media',SHCFG.gcash_qr)||LANDING+'/shop/assets/gcash-qr.png';
  $('gcBox').innerHTML=`<h2 style="margin:26px 0 12px">GCash payment</h2><div class="card" style="display:flex;gap:20px;flex-wrap:wrap;align-items:flex-start">
    <img src="${esc(qr)}" alt="GCash QR" style="width:170px;height:170px;object-fit:contain;border-radius:16px;background:#fff;border:1px solid var(--line)">
    <div style="flex:1;min-width:220px">${ceo?`<div class="form"><div class="fld"><label for="gN">Account name</label><input id="gN" value="${esc(SHCFG.gcash_name||'')}"></div><div class="fld"><label for="gP">GCash number</label><input id="gP" inputmode="tel" value="${esc(SHCFG.gcash_number||'')}"></div></div>
      <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><label class="btn sm" style="cursor:pointer">Upload new QR<input id="gF" type="file" accept="image/*" hidden></label><button class="btn pri" id="gSave">Save</button></div>
      <div class="mut sm" style="margin-top:8px">Customers pay to this QR at checkout. Check it carefully after changing it.</div>`
      :`<div><b>${esc(SHCFG.gcash_name||'')}</b>${SHCFG.gcash_number?` · ${esc(SHCFG.gcash_number)}`:''}</div><div class="mut sm" style="margin-top:8px">Only a CEO can change the GCash QR and account.</div>`}</div></div>`;
  if(ceo){let gf=null;$('gF').onchange=e=>{gf=e.target.files[0]||null;if(gf)$('gcBox').querySelector('img').src=URL.createObjectURL(gf)};
    $('gSave').onclick=async()=>{const b=$('gSave');b.disabled=true;
      try{const o={gcash_name:$('gN').value.trim(),gcash_number:$('gP').value.trim()};let old=SHCFG.gcash_qr;
        if(gf){o.gcash_qr=await putImg('shop-media','qr',gf,1000,'image/png')}
        const r=await rpc('admin_shop_settings',{p_set:o},'Saved');
        if(!r.error){if(gf)dropImg('shop-media',old);loadCatalogPage()}else b.disabled=false}
      catch(e){toast(e.message||'Could not save',true);b.disabled=false}}}
}
document.addEventListener('click',async e=>{
  if(!$('p-catalog')||$('p-catalog').classList.contains('hide'))return;
  if(e.target.closest('#pdNew'))return pdForm();
  const ed=e.target.closest('[data-pedit]');if(ed)return pdForm(CAT.find(x=>x.id===ed.dataset.pedit));
  const tg=e.target.closest('[data-ptog]');
  if(tg){const d=CAT.find(x=>x.id===tg.dataset.ptog);const r=await rpc('admin_product_save',{p:{id:d.id,name:d.name,description:d.description,image_path:d.image_path,sort:d.sort,active:!d.active}},d.active?'Archived: hidden from the shop, still shown on its cards':'Back in the shop');if(!r.error)loadCatalogPage();return}
  const dl=e.target.closest('[data-pdel]');
  if(dl){const d=CAT.find(x=>x.id===dl.dataset.pdel);if(!await confirmBox('Delete “'+d.name+'”?','It is removed from the shop for good. If cards already use it, deleting is blocked. Use Archive to take it off the shop but keep it on those cards.','Delete',true))return;
    const r=await rpc('admin_product_delete',{p_id:d.id},'Deleted');if(!r.error){dropImg('shop-media',d.image_path);loadCatalogPage()}}
});
