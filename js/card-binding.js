/* js/card-binding.js
   What happens when a card is tapped (the brain of the page).
   (Part of LYNQ 2027. See README.md, 'Where to change what'.) */
/* ---------- card binding ---------- */
/* at most one re-draw per screen frame while a slider or text box is being used */
let _rr=0;const rr=()=>{if(_rr)return;_rr=requestAnimationFrame(()=>{_rr=0;render()})};
function setOwnerUI(){
  document.body.classList.add('is-owner');isOwner=true;$('editFab').classList.remove('hidden');$('inboxFab').classList.remove('hidden');$('ownDock').classList.remove('hidden');
  $('visitorNoteSection').classList.add('hidden');$('authPromptBtn').classList.add('hidden');
  $('switchAccountBtn').classList.remove('hidden');fetchInboxNotes();loadPlan();
}
async function handleNfcCardBinding(){
  let uid=new URLSearchParams(location.search).get('card');
  let{data:{session}}=await supabaseClient.auth.getSession();
  /* start the slow calls together instead of one after another (this is the biggest start-up saving) */
  const earlyUid=uid,cardP=earlyUid?supabaseClient.rpc('get_card',{p_uid:earlyUid}).then(r=>r,e=>({data:null,error:e})):null;
  const userP=session?supabaseClient.auth.getUser().then(r=>r.error||null,()=>null):Promise.resolve(null);
  const staffP=session?supabaseClient.rpc('is_staff').then(r=>r.data===true,()=>false):Promise.resolve(false);
  if(session){const ue2=await userP;
    if(ue2&&(ue2.status===401||ue2.status===403||ue2.status===404||/not exist|sub claim|invalid jwt/i.test(ue2.message||''))){try{await supabaseClient.auth.signOut({scope:'local'})}catch(_e){}session=null}}
  setLoginFlag(!!session);
  if(session)isStaff=await staffP;
  if(!uid){const h=new URLSearchParams(location.search).get('u');
    if(h){const r=await supabaseClient.rpc('card_for_handle',{p_handle:h});
      if(r.data)try{localStorage.setItem('lynq_h_'+h.toLowerCase(),r.data)}catch(_e){}
      uid=r.data||(r.error?localStorage.getItem('lynq_h_'+h.toLowerCase()):null);
      if(!uid){infoScreen('Profile not found','Please check the link and try again.');return}}}
  if(!uid)uid=sessionStorage.getItem('pending_lynq_card');
  if(!uid){if(!navigator.onLine){homeOffline();return}if(session)homePicker(session);else homeSignIn();return}
  currentCardUid=uid;curSession=session;
  if(isStaff)$('swTeam').classList.remove('hidden');
  let{data:rec,error}=(cardP&&uid===earlyUid)?await cardP:await supabaseClient.rpc('get_card',{p_uid:uid});
  if(rec&&!error){try{localStorage.setItem('lynq_card_'+uid,JSON.stringify(rec))}catch(_e){}}
  else{const c=localStorage.getItem('lynq_card_'+uid);if(c&&(error||!navigator.onLine)){try{rec=JSON.parse(c);error=null;offline=true}catch(_e){}}}
  if(error||!rec){infoScreen('Card not found','Please check your LYNQ card link and try again.');return}
  curVerified=rec.verified||'';curHandle=rec.handle||'';curRef=rec.ref||'';
  if(rec.disabled&&!(session&&rec.user_id===session.user.id)&&!isStaff){infoScreen('Card locked','The owner has locked this LYNQ card.');return}
  if(!rec.user_id&&!isStaff&&!new URLSearchParams(location.search).get('nt'))supabaseClient.rpc('mark_card_seen',{p_uid:uid}).then(()=>{},()=>{});
  if(!rec.user_id&&!session){claimScreen(uid);if(!termsOk())openLegal('terms',true);return}

  if(rec.bio&&rec.user_id){
    try{const p=JSON.parse(rec.bio);if(p&&typeof p==='object')state={...DEFAULT_STATE,...p}}
    catch(_e){state.bio=rec.bio;if(rec.card_title)state.name=rec.card_title}
  }
  if(session){
    if(rec.user_id===session.user.id)setOwnerUI();
    else if(!rec.user_id){
      claimCover();await askTerms();
      await checkAccount();
      const intended=sessionStorage.getItem('pending_lynq_card')===uid;   // they just pressed "Continue with Google" for this card
      if(myCount>0||!intended){
        if(!await confirmClaim(uid)){location.href=location.pathname+(myUid?'?card='+encodeURIComponent(myUid):'');return}
      }
      sessionStorage.removeItem('pending_lynq_card');
      const res=(await supabaseClient.rpc('claim_card',{p_uid:uid})).data;
      if(res==='taken'){await lynqAlert('This card was just claimed by someone else.','Card already claimed');location.reload();return}
      if(res==='ok'){
        let{data:pr}=await supabaseClient.from('profiles').select('*').eq('user_id',session.user.id).maybeSingle();
        if(!(pr&&pr.bio)){
          const{data:old}=await supabaseClient.from('nfc_cards').select('bio,card_title').eq('user_id',session.user.id).not('bio','is',null).limit(1);
          if(old&&old[0]){pr={bio:old[0].bio,card_title:old[0].card_title};await supabaseClient.from('profiles').upsert({user_id:session.user.id,bio:pr.bio,card_title:pr.card_title})}
        }
        let inherited=false;
        if(pr&&pr.bio){try{const p=JSON.parse(pr.bio);if(p&&typeof p==='object'){state={...DEFAULT_STATE,...p};inherited=true}}catch(_e){}}
        setOwnerUI();justClaimed=true;window._inherited=inherited;
      }
    }
  }else{
    $('authPromptBtn').classList.remove('hidden');
    $('signInLink').onclick=e=>{e.preventDefault();
      if(!termsOk())return openLegal('terms',true);
      sessionStorage.setItem('pending_lynq_card',uid);
      supabaseClient.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname+'?card='+uid,queryParams:{prompt:'select_account'}}})};
  }

  /* A visitor who is signed in with a Google account that has no LYNQ account is treated as a normal public visitor:
     the profile opens right away. We only clean up that sign-in quietly, after the page is shown. */
  let strayGuest=false;
  if(curSession){
    const known=await checkAccount();
    if(known&&!hasAccount&&!isOwner&&rec.user_id)strayGuest=true;
  }

  /* tap counter: counts visitors only, once per browser session. It runs AFTER the page is shown, so the visitor never waits for it. */
  tapCount=+rec.tap_count||0;
  let countTap=false;
  if(!isOwner&&!isStaff&&!offline&&!new URLSearchParams(location.search).get('nt')&&!sessionStorage.getItem('tap_'+uid)){
    sessionStorage.setItem('tap_'+uid,'1');countTap=true;tapCount+=1;
  }
  if(isOwner)restoreDraft();
  render();
  if(isOwner)lastPaths=pathsOf(state);
  if(countTap)supabaseClient.rpc('increment_tap',{p_uid:uid}).then(({data,error:te})=>{
    if(te){console.warn('LYNQ tap counter:',te.message);return}
    if(typeof data==='number'&&data!==tapCount){tapCount=data;const t=$('tapText');if(t)t.innerHTML=`${tapCount}<span class="tl"> tap${tapCount===1?'':'s'}</span>`}
  },e=>console.warn('LYNQ tap counter:',e));
  if(offline)$('offBar').classList.remove('hidden');
  $('menuBtn').classList.remove('hidden');scVisitor=!isOwner;setSc(false,true);   /* starts folded: nothing covers the page until the visitor pulls it up */
  buildMenu();
  if(justClaimed)successScreen(window._inherited);
  if(strayGuest){
    const tried=sessionStorage.getItem('pending_lynq_card')===uid;sessionStorage.removeItem('pending_lynq_card');
    try{await supabaseClient.rpc('delete_my_account')}catch(_e){}
    try{await supabaseClient.auth.signOut({scope:'local'})}catch(_e){}
    curSession=null;setLoginFlag(false);buildMenu();
    if(tried){   // they pressed "Sign in" on purpose but have no LYNQ account: send them to the shop
      const shop=GET_LYNQ_URL+(curRef?(GET_LYNQ_URL.includes('?')?'&':'?')+'ref='+encodeURIComponent(curRef):'');
      infoScreen('No LYNQ account yet','This Google account has no LYNQ card yet. Taking you to the LYNQ shop so you can get your own.<br><br><a class="gbtn primary" href="'+esc(shop)+'" style="text-decoration:none;display:block;text-align:center">Go to the shop</a>');
      setTimeout(()=>location.replace(shop),2200);
    }
  }
}

async function init(){
  populatePlatforms();
  $('clrDots').innerHTML=['#D6248F','#2563eb','#10b981','#f59e0b','#8b5cf6','#ef4444','#06b6d4','#111827'].map(c=>`<i data-c="${c}" style="background:${c}"></i>`).join('');
  $('clrDots').onclick=e=>{const c=e.target.dataset.c;if(c)setCustom({accent:c})};
  $('customClr').addEventListener('input',e=>setCustom({accent:e.target.value}));
  $('customModeSel').addEventListener('change',e=>setCustom({mode:e.target.value}));
  buildSharePanel();
  document.querySelectorAll('.tile').forEach((t,i)=>{const x=document.createElement('span');x.className='tx';x.dataset.i=i;x.textContent='×';t.appendChild(x)});
  document.querySelector('.tiles').addEventListener('click',e=>{const x=e.target.closest('.tx');if(!x)return;e.preventDefault();e.stopPropagation();state.photos[+x.dataset.i]='';render()},true);
  $('avRm').onclick=()=>{state.avatar='';render()};$('cvRm').onclick=()=>{state.cover='';render()};
  /* the menu eases in and out instead of just appearing */
  const pops=()=>{const p=$('menuPanel');if(p.classList.contains('hidden')||p.classList.contains('out'))return;
    p.classList.add('out');$('menuBtn').classList.remove('open');clearTimeout(p._t);p._t=setTimeout(()=>{p.classList.add('hidden');p.classList.remove('out')},170)};
  $('menuBtn').onclick=e=>{e.stopPropagation();const p=$('menuPanel'),isOpen=!p.classList.contains('hidden')&&!p.classList.contains('out');
    if(isOpen){pops();return}
    clearTimeout(p._t);p.classList.remove('out');buildMenu();p.classList.remove('hidden');$('menuBtn').classList.add('open')};
  $('scBtn').onclick=e=>{e.stopPropagation();pops();setSc(true)};
  /* swipe up on the handle opens the sheet; swipe down on the open sheet closes it */
  {let y0=null;const sb=$('scBtn'),sp=$('scPanel');
   sb.addEventListener('touchstart',e=>{y0=e.touches[0].clientY},{passive:true});
   sb.addEventListener('touchend',e=>{if(y0!==null&&y0-e.changedTouches[0].clientY>18){e.preventDefault();pops();setSc(true)}y0=null});
   sp.addEventListener('touchstart',e=>{y0=sp.scrollTop<=0?e.touches[0].clientY:null},{passive:true});
   sp.addEventListener('touchend',e=>{if(y0!==null&&e.changedTouches[0].clientY-y0>70)setSc(false);y0=null},{passive:true});}
  addEventListener('resize',fitSc);
  document.addEventListener('click',e=>{if(!e.target.closest('.pop'))pops()});
  $('mContacts').onclick=()=>{pops();openContacts()};
  $('goMineBtn').onclick=$('mGoMine').onclick=()=>{pops();if(myUid)location.href=location.pathname+'?card='+encodeURIComponent(myUid)};
  $('mSaveThis').onclick=()=>{pops();saveLynqContact(true)};
  $('mSignIn').onclick=()=>{pops();const a=$('signInLink');if(a)a.click()};
  $('mModes').onclick=()=>{pops();openModes()};
  $('mSettings').onclick=()=>{pops();openSettings()};$('setClose').onclick=closeSettings;$('setOv').onclick=e=>{if(e.target===$('setOv'))closeSettings()};
  $('setDelAccount').onclick=()=>{closeSettings();deleteMyAccount()};
  $('mCards').onclick=()=>{pops();openMyCards()};$('mStats').onclick=()=>{pops();openStats()};
  $('mInstall').onclick=()=>{pops();installApp()};$('mAdmin').onclick=()=>{location.href='admin.html'};
  $('saveHandleBtn').onclick=saveHandle;
  $('copyHandleBtn').onclick=async()=>{try{await navigator.clipboard.writeText(shareUrl());lynqAlert('Link copied.','Done')}catch(_e){}};
  $('bizOn').addEventListener('change',e=>{BZ().on=e.target.checked;render()});
  $('bizOpen').addEventListener('change',e=>{BZ().open=e.target.checked;render()});
  $('bizOpenLabel').addEventListener('change',e=>{BZ().label=e.target.value;render()});
  $('bizBtn').addEventListener('change',e=>{BZ().btn=e.target.value;render()});
  $('bizBook').addEventListener('input',e=>{BZ().book=e.target.value;rr()});
  $('bizMsg').addEventListener('input',e=>{BZ().msg=e.target.value;rr()});
  $('bizPhotoFile').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)compressImage(f,360,.6,u=>{bizPhoto=u;$('bizPhotoTxt').textContent='Photo added'})});
  $('addBizBtn').addEventListener('click',()=>{
    const n=$('bizName').value.trim();if(!n)return;const b=BZ();
    if(b.items.length>=12){lynqAlert('You can add up to 12 items.','Limit reached');return}
    b.items.push({name:n,price:$('bizPrice').value.trim(),desc:$('bizDesc').value.trim(),photo:bizPhoto});
    bizPhoto='';['bizName','bizPrice','bizDesc'].forEach(id=>$(id).value='');$('bizPhotoTxt').textContent='Add photo';render();
  });
  document.addEventListener('click',e=>{const im=e.target.closest('[data-gi]');if(im){galShow(+im.dataset.gi,false);$('galleryModal').classList.add('open')}});
  document.addEventListener('click',e=>{const a=e.target.closest('[data-trk]');if(a&&!isOwner&&!isStaff&&!offline&&currentCardUid)supabaseClient.rpc('track_click',{p_uid:currentCardUid,p_key:a.dataset.trk})});
  $('tabNotes').onclick=()=>inboxTab('notes');$('tabContacts').onclick=()=>inboxTab('contacts');
  await handleNfcCardBinding().catch(()=>infoScreen('Please tap your LYNQ card','Or paste your LYNQ portfolio exact URL.'));

  $('eduRoadmapToggle').addEventListener('click',()=>$('eduRoadmapBox').classList.toggle('open'));
  $('workToggle').addEventListener('click',()=>$('workBox').classList.toggle('open'));
  $('shareBtn').addEventListener('click',()=>openQr());   // the share button opens the QR + link sheet
  const modal=(openId,modalId,closeId)=>{
    if(openId)$(openId).addEventListener('click',()=>$(modalId).classList.add('open'));
    $(closeId).addEventListener('click',()=>$(modalId).classList.remove('open'));
    $(modalId).addEventListener('click',e=>{if(e.target.id===modalId)$(modalId).classList.remove('open')});
  };
  modal(null,'qrModal','closeQrBtn');modal(null,'galleryModal','closeGalleryBtn');modal(null,'contactsModal','closeContactsBtn');modal(null,'cardsModal','closeCardsBtn');modal(null,'notifModal','closeNotifBtn');modal(null,'qrpModal','closeQrpBtn');modal(null,'reportModal','closeReportBtn');modal(null,'statsModal','closeStatsBtn');
  $('openGalleryBtn').addEventListener('click',()=>{galShow(0,false);$('galleryModal').classList.add('open')});
  $('galPrev').addEventListener('click',()=>galShow(gi-1,true));
  $('galNext').addEventListener('click',()=>galShow(gi+1,true));
  let sx=null;const st=$('galStage');
  st.addEventListener('touchstart',e=>{sx=e.touches[0].clientX},{passive:true});
  st.addEventListener('touchend',e=>{if(sx===null)return;const dx=e.changedTouches[0].clientX-sx;sx=null;if(Math.abs(dx)>40)galShow(gi+(dx<0?1:-1),true)});

  $('switchAccountBtn').addEventListener('click',async e=>{e.preventDefault();await supabaseClient.auth.signOut();await supabaseClient.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.href,queryParams:{prompt:'select_account'}}})});
  $('nameEl').addEventListener('input',e=>state.name=e.target.textContent);
  $('bioEl').addEventListener('input',e=>state.bio=e.target.textContent);
  $('opRange').addEventListener('input',e=>{state.coverOpacity=e.target.value/100;rr()});
  document.querySelectorAll('.seg button').forEach(b=>b.addEventListener('click',()=>{const sel=$(b.parentElement.dataset.for);sel.value=b.dataset.v;sel.dispatchEvent(new Event('change'))}));
  $('showTapsSw').addEventListener('change',e=>{state.showTaps=e.target.checked;render()});
  $('showPlanSw').addEventListener('change',e=>{state.showPlan=e.target.checked;render()});
  $('layoutStyleSel').addEventListener('change',e=>{state.layoutStyle=e.target.value;render()});
  $('iconStyleSel').addEventListener('change',e=>{state.iconStyle=e.target.value;render()});
  [['workCityCountry','workCityCountry'],['languagesInput','languages'],['hobbiesInput','hobbies'],['phoneInput','phone'],['emailInput','email'],['qrNameInput','qrName']].forEach(([id,k])=>$(id).addEventListener('input',e=>{state[k]=e.target.value;render()}));

  [['photoFile1',0],['photoFile2',1],['photoFile3',2]].forEach(([id,idx])=>$(id).addEventListener('change',e=>{
    const f=e.target.files[0];if(!f)return;
    compressImage(f,600,.7,u=>{state.photos=state.photos||[];state.photos[idx]=u;render()})}));
  $('avatarFile').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)openCropper(f,'avatar',u=>{state.avatar=u;render()})});
  $('coverFile').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)openCropper(f,'cover',u=>{state.cover=u;render()})});
  $('qrFile').addEventListener('change',e=>{const f=e.target.files[0];if(f)compressImage(f,600,.8,u=>{state.qrImage=u;render()})});

  $('toggleNoteBtn').addEventListener('click',()=>{const d=$('noteDrawer');d.classList.toggle('open');$('toggleNoteBtn').textContent=d.classList.contains('open')?'Cancel':'Leave a note'});
  $('addEduBtn').addEventListener('click',()=>{
    const school=$('eduSchoolInput').value.trim();if(!school)return;
    state.educationMilestones=state.educationMilestones||[];
    state.educationMilestones.push({level:$('eduLevelInput').value,school,year:$('eduYearInput').value.trim(),program:$('eduProgramInput').value.trim(),achievements:$('eduAchieveInput').value.trim()});
    ['eduSchoolInput','eduYearInput','eduProgramInput','eduAchieveInput'].forEach(id=>$(id).value='');render();
  });
  $('addWorkBtn').addEventListener('click',()=>{
    const role=$('workRole').value.trim();if(!role)return;
    state.work=state.work||[];state.work.push({role,company:$('workCompany').value.trim(),duration:$('workDuration').value.trim()});
    ['workRole','workCompany','workDuration'].forEach(id=>$(id).value='');render();
  });
  $('addLinkBtn').addEventListener('click',()=>{
    const platform=$('platformSel').value,url=$('linkUrl').value.trim();if(!url)return;
    if(state.links.length>=planLinks()){planLimitNudge();return}
    state.links.push({platform,url,customName:platform==='website'?$('customNameInput').value.trim():'',logo:platform==='website'?pendingLogo:''});pendingLogo='';syncLogoUI();
    $('linkUrl').value=platform==='whatsapp'?'https://wa.me/':'';$('customNameInput').value='';render();
  });
  $('logoFile').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)compressLogo(f,u=>{pendingLogo=u;syncLogoUI()})});
  $('logoRm').addEventListener('click',()=>{pendingLogo='';syncLogoUI()});
  $('doneBtn').addEventListener('click',()=>{editing=false;render()});
  $('saveBtn').addEventListener('click',async()=>{
    const s=$('statusEl');
    if(!isOwner){s.textContent='Only the verified owner can save changes.';return}
    /* anything typed but not added yet (education, work, link) is added first, so nothing is lost */
    if($('eduSchoolInput').value.trim())$('addEduBtn').click();
    if($('workRole').value.trim())$('addWorkBtn').click();
    {const u=$('linkUrl').value.trim();if(u&&!/^https?:\/\/wa\.me\/?$/.test(u))$('addLinkBtn').click()}
    s.textContent='Saving...';
    try{if(!(await persist()))throw new Error(persist.err||'Please tap Save & publish again.');s.textContent='';
      editing=false;render();window.scrollTo({top:0,behavior:'smooth'});
      if(typeof lynqToast==='function')lynqToast('Saved. Your changes are now live.')}
    catch(err){s.textContent=err?.message||'Please tap Save & publish again.'}
  });
  $('editFab').addEventListener('click',()=>{editing=!editing;$('inboxPanel').classList.add('hidden');render();maybeTour()});
  $('tcNext').onclick=()=>{if(tourI>=TOUR.length-1)endTour();else showTour(tourI+1,1)};
  $('tcBack').onclick=()=>{if(tourI>0)showTour(tourI-1,-1)};
  $('tcSkip').onclick=endTour;
  $('mGet').addEventListener('click',()=>pops());
  $('mWeb').onclick=()=>{pops();window.open(new URL(GET_LYNQ_URL).origin+'/','_blank','noopener')};
  $('mCommunity').onclick=()=>{pops();window.open(COMMUNITY_URL,'_blank','noopener')};$('mRef').onclick=()=>{pops();showReferral()};
  $('bizTpl').addEventListener('click',e=>{const x=e.target.closest('button[data-t]');if(x)applyBizTpl(x.dataset.t)});
  $('bellBtn').onclick=openNotifs;$('reportBtn').onclick=openReport;$('rpSend').onclick=sendReport;
  $('rpImg').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)compressImage(f,1000,.7,u=>{rpFile=u;$('rpImgTxt').textContent='Image attached'})});
  setInterval(()=>{if(document.visibilityState==='visible')loadNotifs()},60000);
  $('mTour').onclick=()=>{pops();editing=true;$('inboxPanel').classList.add('hidden');render();setTimeout(startTour,300)};
  $('inboxFab').addEventListener('click',()=>{editing=false;render();$('inboxPanel').classList.toggle('hidden');const inboxOpen=!$('inboxPanel').classList.contains('hidden');$('inboxFab').classList.toggle('on',inboxOpen);fetchInboxNotes();if(inboxOpen)setTimeout(()=>$('inboxPanel').scrollIntoView({behavior:'smooth',block:'start'}),60)});
  $('closeInboxBtn').addEventListener('click',()=>$('inboxFab').classList.remove('on'));
  $('dkShare').addEventListener('click',()=>$('shareBtn').click());
  $('dkCards').addEventListener('click',()=>openMyCards());
  $('closeInboxBtn').addEventListener('click',()=>$('inboxPanel').classList.add('hidden'));
  $('sendNoteBtn').addEventListener('click',async()=>{
    const msg=$('visitorNoteText').value.trim(),ns=$('noteStatusEl');
    if(!msg){ns.textContent='Please write a message first.';return}
    ns.textContent='Sending note...';
    const{data:{session}}=await supabaseClient.auth.getSession();
    const{data:okNote,error}=await supabaseClient.rpc('leave_note',{p_card_uid:currentCardUid,p_message:msg});
    if(error||okNote!==true)ns.textContent='Could not send right now. Please try again later.';else{ns.textContent='Note sent successfully!';$('visitorNoteText').value=''}
  });
}
