/* js/admin-dash.js
   The Dashboard page: key numbers, statistics charts, money snapshot (founders), backup. */

let DASH_DAYS=30;
LOADERS.dash=loadDash;
async function loadDash(){
  const p=$('p-dash');
  if(!p.dataset.ready)p.innerHTML=pageHead('Dashboard','How LYNQ is doing')+'<div class="empty">Loading…</div>';
  const[st,ins,fin,bk]=await Promise.all([sb.rpc('admin_stats'),sb.rpc('admin_insights',{p_days:DASH_DAYS}),isFounder()?sb.rpc('fin_list'):Promise.resolve({}),isFounder()?sb.rpc('admin_backup_last'):Promise.resolve({})]);
  const s=st.data,i=ins.data;
  if(!s){p.innerHTML=pageHead('Dashboard','')+'<div class="empty">Could not load. Check your connection and the SQL step.</div>';return}
  p.dataset.ready=1;OPENREP=(i&&i.open_reports)||0;buildNav();if(typeof refreshOrdBadge==='function')refreshOrdBadge();if(typeof refreshRevBadge==='function')refreshRevBadge();if(typeof refreshPlanBadge==='function')refreshPlanBadge();
  const claimedPct=s.cards?Math.round(100*s.claimed/s.cards):0;
  const lastAt=bk&&bk.data&&bk.data.at?new Date(bk.data.at).getTime():0,days=lastAt?Math.floor((Date.now()-lastAt)/864e5):null,warn=days===null||days>=14,bkMissing=!!(bk&&bk.error);
  let money='';
  if(fin.data){
    const M=computeMoney(fin.data.rows,fin.data.settings);
    money=`<h2 style="margin:6px 0 10px">Money</h2><div class="grid kpis">
      <div class="kpi"><span>Total sales</span><b>${peso(M.t.sales)}</b><small>${num(M.t.cards)} cards sold</small></div>
      <div class="kpi"><span>Total expenses</span><b>${peso(M.t.exp)}</b></div>
      <div class="kpi ${M.t.net<0?'neg':''}"><span>Net profit</span><b>${peso(M.t.net)}</b></div>
      <div class="kpi hi"><span>Cash on hand</span><b>${peso(M.cash)}</b><small>We owe ${peso(M.owe)} · Owed to us ${peso(M.owed)}</small></div></div>`;
  }
  const taps=(i&&i.taps_by_day)||[],sign=(i&&i.signups_by_day)||[];
  const sumTaps=taps.reduce((a,d)=>a+d.n,0),sumSign=sign.reduce((a,d)=>a+d.n,0);
  p.innerHTML=pageHead('Dashboard','How LYNQ is doing',`<div class="seg" role="group" aria-label="Time range">${[7,30,90].map(d=>`<button data-days="${d}" class="${d===DASH_DAYS?'on':''}">${d} days</button>`).join('')}</div>`)+
  `<div class="grid kpis">
    <div class="kpi hi"><span>Cards made</span><b>${num(s.cards)}</b><small>${num(s.claimed)} claimed (${claimedPct}%)</small></div>
    <div class="kpi"><span>Users</span><b>${num(s.users)}</b><small>${num(i&&i.verified||0)} verified · ${num(i&&i.business_profiles||0)} business</small></div>
    <div class="kpi"><span>Total taps</span><b>${num(s.taps)}</b><small>${num(sumTaps)} in last ${DASH_DAYS} days</small></div>
    <div class="kpi"><span>Open reports</span><b>${num(i&&i.open_reports||0)}</b><small><a href="#rep" data-go="rep">Go to reports</a></small></div>
  </div>${money}
  <div class="grid two" style="margin-top:14px">
    <div class="card"><h3>Taps per day <span class="chip p">${num(sumTaps)}</span></h3>${areaChart(taps,{label:'Taps per day'})}</div>
    <div class="card"><h3>New users per day <span class="chip p">${num(sumSign)}</span></h3>${areaChart(sign,{label:'New users per day',color:'#1B1220'})}</div>
    <div class="card"><h3>Card status</h3>${donut([{k:'Claimed',n:Math.max(0,s.claimed-(s.disabled||0)),c:'#D6248F'},{k:'Blocked',n:s.disabled||0,c:'#1B1220'},{k:'Unclaimed',n:s.unclaimed,c:'#E4D9CB'}])}</div>
    <div class="card"><h3>Most clicked links</h3>${hbars(((i&&i.top_links)||[]).map(x=>({k:x.platform,n:+x.n})))}</div>
    <div class="card"><h3>Themes in use</h3>${hbars(((i&&i.themes)||[]).map(x=>({k:x.k,n:+x.n})),null,'#1B1220')}</div>
    <div class="card"><h3>Busiest cards</h3>${hbars(((i&&i.top_cards)||[]).map(x=>({k:x.uid,n:+x.n})))}</div>
  </div>
  ${isFounder()?`<div class="card" style="margin-top:14px"><h3>Full database backup</h3>
    ${bkMissing?'<div class="note">Run <b>sql/15-full-backup.sql</b> in Supabase (SQL Editor) once to turn this on.</div>':`<div class="${warn?'note':'note ok'}">${days===null?'No full backup has been downloaded yet.':'Last full backup: '+(days===0?'today':days+' day'+(days>1?'s':'')+' ago')+'.'}${warn?' Time for a new one. Do it every 2 weeks (or at least monthly) and keep the file somewhere private.':''}</div>
    <button class="btn pri" id="bkBtn">${ic('download')}Download full backup (JSON)</button>
    <div class="mut sm" id="bkProg" style="margin-top:8px">Contains every table (cards, profiles, taps, contacts, reports, money, orders, reviews, shop, team, logs), the list of accounts (email only) and the list of stored files. Not included: passwords, API secrets, and the photo files themselves (they stay in Supabase Storage).</div>`}</div>`:''}</div>`;
}
$('p-dash').addEventListener('click',async e=>{
  const d=e.target.closest('[data-days]');if(d){DASH_DAYS=+d.dataset.days;loadDash();return}
  if(!e.target.closest('#bkBtn'))return;
  const btn=$('bkBtn'),prog=$('bkProg');btn.disabled=true;
  try{
    const t=await sb.rpc('admin_backup_tables');if(t.error||!Array.isArray(t.data))throw new Error(t.error?t.error.message:'no list');
    const tables=t.data,total=tables.reduce((n,x)=>n+Number(x.rows),0),parts=['{"app":"LYNQ 2027","kind":"full-backup","exported_at":'+JSON.stringify(new Date().toISOString())+',"exported_by":'+JSON.stringify((ME&&ME.email)||'')+',"counts":'+JSON.stringify(Object.fromEntries(tables.map(x=>[x.name,Number(x.rows)])))+',"tables":{'];
    let done=0,ok=true,first=true;
    for(const x of tables){
      const rows=[];
      for(let off=0;off<Number(x.rows);off+=200){
        const r=await sb.rpc('admin_backup_page',{p_table:x.name,p_offset:off,p_limit:200});
        if(r.error||!Array.isArray(r.data))throw new Error(x.name+': '+(r.error?r.error.message:'bad page'));
        rows.push(...r.data);done+=r.data.length;prog.textContent='Backing up... '+Math.min(100,Math.round(100*done/Math.max(1,total)))+'% ('+x.name+')';
      }
      if(rows.length<Number(x.rows))ok=false;   /* rows changed while reading is fine; fewer than expected is flagged */
      parts.push((first?'':',')+JSON.stringify(x.name)+':'+JSON.stringify(rows));first=false;
    }
    parts.push('},"complete":'+ok+'}');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(parts,{type:'application/json'}));a.download='lynq-full-backup-'+today()+'.json';a.click();
    await sb.rpc('admin_backup_done',{p_rows:total});
    toast(ok?'Full backup downloaded':'Backup downloaded (some rows changed while reading; run it again to be sure)');loadDash();
  }catch(err){btn.disabled=false;prog.textContent='';toast('Backup failed: '+(err.message||err),true)}
});
