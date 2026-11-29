/* js/admin-themes.js
   Admin > Theme logos: the small floating logo at the bottom right of a profile.
   Built-in brand themes (LYNQ, ReconTech, Davao, Zap it) are locked. Founders and CEOs can set the logo + link of any other theme
   (for example a future event theme). Needs sql/14-theme-logos.sql. */
const BUILTIN_LOGOS=[['LYNQ','lynq.ph','https://lynq.ph'],['ReconTech','recontechph.com','https://recontechph.com/'],['Davao','davaocity.gov.ph','https://davaocity.gov.ph/'],['Zap it','placeholder bolt badge for now','']];
let TLOGOS=[],tlImg={path:null,file:null};
LOADERS.themes=loadThemeLogos;
async function loadThemeLogos(){
  const p=$('p-themes');
  p.innerHTML=pageHead('Theme logos','The small floating logo at the bottom right of every profile','<button class="btn pri" id="tlNew">'+ic('plus')+'Add theme logo</button>')+
   `<div class="card" style="margin-bottom:16px"><h3>How it works</h3>
    <div class="mut" style="margin:4px 0 10px">Every theme shows the transparent LYNQ logo, linking to lynq.ph. Special and event themes can show their own logo and link instead. The four built-in brand themes are locked and cannot be edited here:</div>
    <div class="row" style="gap:8px;flex-wrap:wrap">${BUILTIN_LOGOS.map(b=>`<span class="chip p" title="Locked">🔒 ${esc(b[0])} · ${esc(b[1])}</span>`).join('')}</div></div>
    <div id="tlForm"></div><div id="tlList"><div class="empty">Loading…</div></div>`;
  const{data,error}=await sb.rpc('admin_theme_badges');
  if(error){$('tlList').innerHTML='<div class="empty">Could not load. Did you run sql/14-theme-logos.sql?</div>';return}
  TLOGOS=data||[];drawThemeLogos();
}
const tlUrl=p=>p?sb.storage.from('shop-media').getPublicUrl(p).data.publicUrl:'';
function drawThemeLogos(){
  $('tlList').innerHTML=TLOGOS.length?TLOGOS.map(t=>`<div class="card" style="margin-bottom:12px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;${t.active?'':'opacity:.6'}">
    <div style="width:120px;height:64px;border-radius:14px;background:repeating-conic-gradient(#eee 0 25%,#fff 0 50%) 0 0/16px 16px;display:grid;place-items:center;flex:none">${t.logo_path?`<img src="${esc(tlUrl(t.logo_path))}" alt="" style="max-width:104px;max-height:52px;object-fit:contain;${t.plate?'background:#fff;border-radius:8px;padding:4px 8px':''}">`:'<span class="mut sm">no logo</span>'}</div>
    <div style="flex:1;min-width:200px"><div class="row" style="gap:8px;flex-wrap:wrap"><b>${esc(t.label||t.theme_key)}</b><span class="chip">${esc(t.theme_key)}</span><span class="chip ${t.active?'g':''}">${t.active?'Live':'Hidden'}</span></div>
     <div class="mut sm" style="margin-top:4px">${t.link_url?`Opens <a href="${esc(t.link_url)}" target="_blank" rel="noopener">${esc(t.link_url)}</a>`:'No link (logo is not clickable)'}${t.updated_by?' · edited by '+esc(t.updated_by):''}</div>
     <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm" data-tledit="${esc(t.theme_key)}">${ic('edit')}Edit</button><button class="btn sm" data-tltog="${esc(t.theme_key)}">${t.active?'Hide':'Show again'}</button><button class="btn sm dng" data-tldel="${esc(t.theme_key)}">${ic('trash')}Delete</button></div></div></div>`).join(''):'<div class="empty">No theme logos yet. Event themes added later can get their logo here.</div>';
}
function tlForm(t){
  t=t||{};tlImg={path:t.logo_path||null,file:null};
  $('tlForm').innerHTML=`<div class="card" style="margin-bottom:16px"><h3>${t.theme_key?'Edit theme logo':'Add theme logo'}</h3>
   <div class="form"><div class="fld"><label for="tK">Theme key</label><input id="tK" maxlength="39" autocapitalize="off" value="${esc(t.theme_key||'')}" ${t.theme_key?'readonly':''} placeholder="e.g. christmas-2027"></div>
   <div class="fld"><label for="tN">Name (just for you)</label><input id="tN" maxlength="60" value="${esc(t.label||'')}" placeholder="e.g. Christmas 2027"></div>
   <div class="fld" style="grid-column:1/-1"><label for="tL">Link (optional)</label><input id="tL" inputmode="url" autocapitalize="off" value="${esc(t.link_url||'')}" placeholder="https://…"></div>
   <div class="fld" style="grid-column:1/-1"><label>Logo</label><div class="row" style="gap:12px;flex-wrap:wrap"><img id="tPrev" alt="" style="max-width:150px;max-height:60px;object-fit:contain;background:repeating-conic-gradient(#eee 0 25%,#fff 0 50%) 0 0/16px 16px;border-radius:10px;${t.logo_path?'':'display:none'}" ${t.logo_path?`src="${esc(tlUrl(t.logo_path))}"`:''}>
     <label class="btn sm" style="cursor:pointer">Choose logo<input id="tF" type="file" accept="image/png,image/webp,image/jpeg" hidden></label></div>
     <div class="mut sm" style="margin-top:6px">A PNG with a transparent background looks best.</div></div>
   <div class="fld"><label class="row" style="gap:8px;cursor:pointer"><input id="tP" type="checkbox" ${t.plate===false?'':'checked'} style="width:auto"> Put the logo on a white badge</label><div class="mut sm">Turn off for a logo that already has a transparent background and works on any colour.</div></div>
   </div>
   <div class="row" style="gap:8px;margin-top:14px"><button class="btn pri" id="tSave" data-active="${t.active===false?'0':'1'}">Save</button><button class="btn" id="tCancel">Cancel</button></div>
   <div class="mut sm" style="margin-top:8px">The theme key is the name used in the code for that theme. Ask the developer for it when a new event theme is added. LYNQ, ReconTech, Davao and Zap it are locked.</div></div>`;
  $('tF').onchange=e=>{const f=e.target.files[0];if(!f)return;if(f.size>15*1024*1024){toast('That picture is too large (max 15 MB)',true);e.target.value='';return}
    tlImg.file=f;$('tPrev').src=URL.createObjectURL(f);$('tPrev').style.display=''};
  $('tCancel').onclick=()=>$('tlForm').innerHTML='';
  $('tSave').onclick=saveThemeLogo;$('tK').focus();$('tlForm').scrollIntoView({behavior:'smooth',block:'start'});
}
async function saveThemeLogo(){
  const b=$('tSave'),key=$('tK').value.trim().toLowerCase(),link=$('tL').value.trim();
  if(!/^[a-z0-9][a-z0-9-]{1,38}$/.test(key))return toast('Theme key: lowercase letters, numbers and dashes only',true);
  if(['lynq-team','recon-tech','davao','zap-it','custom'].includes(key))return toast('That theme is built in and locked',true);
  if(link&&!/^https?:\/\/\S+$/i.test(link))return toast('The link must start with https://',true);
  if(!tlImg.path&&!tlImg.file)return toast('Please choose a logo',true);
  b.disabled=true;
  try{
    const old=(TLOGOS.find(x=>x.theme_key===key)||{}).logo_path;let path=tlImg.path;
    if(tlImg.file)path=await putImg('shop-media','theme-logos',tlImg.file,512,'image/png',true);
    const r=await rpc('admin_theme_badge_save',{p:{theme_key:key,label:$('tN').value.trim(),logo_path:path,link_url:link,plate:$('tP').checked,active:b.dataset.active!=='0'}},'Saved');
    if(r.error){b.disabled=false;return}
    if(old&&old!==path)dropImg('shop-media',old);
    loadThemeLogos();
  }catch(e){toast(e.message||'Could not save',true);b.disabled=false}
}
document.addEventListener('click',async e=>{
  if(!$('p-themes')||$('p-themes').classList.contains('hide'))return;
  if(e.target.closest('#tlNew'))return tlForm();
  const ed=e.target.closest('[data-tledit]');if(ed)return tlForm(TLOGOS.find(x=>x.theme_key===ed.dataset.tledit));
  const tg=e.target.closest('[data-tltog]');
  if(tg){const t=TLOGOS.find(x=>x.theme_key===tg.dataset.tltog);const r=await rpc('admin_theme_badge_save',{p:{...t,active:!t.active}},t.active?'Hidden':'Showing again');if(!r.error)loadThemeLogos();return}
  const dl=e.target.closest('[data-tldel]');
  if(dl){if(!await confirmBox('Delete this theme logo?','That theme goes back to the transparent LYNQ logo.','Delete',true))return;
    const t=TLOGOS.find(x=>x.theme_key===dl.dataset.tldel),r=await rpc('admin_theme_badge_delete',{p_key:dl.dataset.tldel},'Deleted');if(!r.error){dropImg('shop-media',t&&t.logo_path);loadThemeLogos()}}
});
