/* js/modes.js
   Premium: two profiles on one card ("profile modes").
   The live profile is what visitors see. The other one is parked, and only the owner can switch to it.
   Database side: sql/29-card-design-profile-modes.sql. */
let MODES=null;
async function loadModes(){
  if(!isOwner||!curSession){MODES=null;drawModesBits();return}
  try{const{data}=await supabaseClient.rpc('my_profile_modes');MODES=data||null}catch(_e){MODES=null}
  drawModesBits();
}
function drawModesBits(){
  const m=$('mModes');if(m){m.classList.toggle('hidden',!isOwner);const t=m.querySelector('span');if(t)t.textContent=(MODES&&MODES.other)?'Switch profile':'Two profiles'}
  const h=document.querySelector('.ed-head p');
  if(h&&MODES&&MODES.other)h.textContent=(typeof PLAN!=='undefined'&&PLAN?'Your plan: '+PLAN_NAME[PLAN.plan]+' · ':'')+'Live now: '+MODES.live;
}
const mdClose=()=>{const o=$('mdOv');o.classList.remove('open');o.setAttribute('aria-hidden','true')};
async function openModes(){
  if(!isOwner||!curSession)return;
  if(editing){await lynqAlert('Save or close the editor first, then open this again.','Finish editing');return}
  await loadModes();
  const o=$('mdOv'),b=$('mdBox'),prem=!!(MODES&&MODES.premium);
  if(!prem){
    b.innerHTML=`<h3>Two profiles, one card</h3><p class="md-p">With <b>Premium</b> you keep two profiles on the same card, for example Business and Personal, and switch between them in two taps. Visitors only ever see the one that is live. Only you can see both.</p>
      <button class="gbtn primary" id="mdUp" type="button">See Premium</button><button class="gbtn" id="mdX" type="button">Close</button>`;
    $('mdUp').onclick=()=>{mdClose();openPlanSheet()};
  }else if(!MODES.other){
    b.innerHTML=`<h3>Add a second profile</h3><p class="md-p">Keep two profiles on this card and switch whenever you need. Visitors only ever see the live one.</p>
      <label class="md-f"><span>Name of your current profile</span><input id="mdA" maxlength="24" value="Business"></label>
      <label class="md-f"><span>Name of the second profile</span><input id="mdB" maxlength="24" value="Personal"></label>
      <p class="md-s">The second profile starts fresh with your name and theme. Photos and links are not copied, so nothing is shared by accident.</p>
      <button class="gbtn primary" id="mdGo" type="button">Create second profile</button><button class="gbtn" id="mdX" type="button">Close</button>`;
    $('mdGo').onclick=async()=>{
      $('mdGo').disabled=true;
      const{error}=await supabaseClient.rpc('create_second_profile',{p_live:$('mdA').value,p_other:$('mdB').value});
      if(error){$('mdGo').disabled=false;mdClose();await lynqAlert(error.message,'Could not create it');return}
      location.reload();
    };
  }else{
    b.innerHTML=`<h3>Your profiles</h3><p class="md-p">One card, one link. Visitors only see the profile that is live.</p>
      <div class="md-row live"><div><b>${esc(MODES.live)}</b><small>Visitors see this now</small></div><span class="md-pill">LIVE NOW</span></div>
      <div class="md-row"><div><b>${esc(MODES.other)}</b><small>Only you can see this</small></div><button class="gbtn primary md-sw" id="mdSw" type="button">Switch to this</button></div>
      <details class="set-adv"><summary>Rename or remove</summary>
        <label class="md-f"><span>Live profile name</span><input id="mdA" maxlength="24" value="${esc(MODES.live)}"></label>
        <label class="md-f"><span>Other profile name</span><input id="mdB" maxlength="24" value="${esc(MODES.other)}"></label>
        <button class="gbtn" id="mdSave" type="button">Save names</button>
        <button class="set-quiet" id="mdDel" type="button" style="margin-top:8px">Remove the second profile</button>
      </details>
      <button class="gbtn" id="mdX" type="button">Close</button>`;
    $('mdSw').onclick=async()=>{
      mdClose();
      if(!await lynqConfirm({title:'Switch to '+MODES.other+'?',text:'Visitors who tap your card will see "'+MODES.other+'" right away. "'+MODES.live+'" is kept and only you can see it.',ok:'Switch',cancel:true})){openModes();return}
      const{error}=await supabaseClient.rpc('switch_profile_mode');
      if(error){await lynqAlert(error.message,'Could not switch');return}
      location.reload();
    };
    $('mdSave').onclick=async()=>{
      const{error}=await supabaseClient.rpc('rename_profile_modes',{p_live:$('mdA').value,p_other:$('mdB').value});
      if(error){mdClose();await lynqAlert(error.message,'Could not save');return}
      location.reload();
    };
    $('mdDel').onclick=async()=>{
      mdClose();
      if(!await lynqConfirm({danger:true,title:'Remove the second profile?',text:'"'+MODES.other+'" and its photos will be deleted for good. "'+MODES.live+'" stays live and is not affected.',word:'DELETE',ok:'Remove profile',cancel:true})){openModes();return}
      try{
        const{data}=await supabaseClient.from('profiles').select('alt_bio').eq('user_id',curSession.user.id).maybeSingle();
        const alt=data&&data.alt_bio?JSON.parse(data.alt_bio):null;
        if(alt){const gone=[...pathsOf(alt)];if(gone.length)await supabaseClient.storage.from('profile-photos').remove(gone)}
      }catch(_e){}
      const{error}=await supabaseClient.rpc('delete_second_profile');
      if(error){await lynqAlert(error.message,'Could not remove it');return}
      location.reload();
    };
  }
  $('mdX').onclick=mdClose;
  o.classList.add('open');o.setAttribute('aria-hidden','false');
}
