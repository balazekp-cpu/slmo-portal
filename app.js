const C=window.SLMO_CONFIG;
const state={standings:[],matches:[],tournaments:[],teams:[],season:"2026/27",demo:false};
const val=(o,...keys)=>{for(const k of keys)if(o[k]!==undefined&&o[k]!=="")return o[k];return""};
const num=v=>Number(String(v??0).replace(",","."))||0;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
const dateText=v=>{if(!v)return"";const s=String(v),m=s.match(/^Date\((\d+),(\d+),(\d+)\)$/);return m?new Date(+m[1],+m[2],+m[3]).toLocaleDateString("sl-SI"):s};
const medal=p=>p===1?"🥇":p===2?"🥈":p===3?"🥉":String(p);
function parseGviz(text){const a=text.indexOf("{"),b=text.lastIndexOf("}");if(a<0||b<0)throw Error("Neveljaven odgovor.");const j=JSON.parse(text.slice(a,b+1)),cols=j.table.cols.map(c=>c.label||c.id);return j.table.rows.map(r=>{const o={};(r.c||[]).forEach((c,i)=>o[cols[i]||`c${i}`]=c?.f??c?.v??"");return o})}
async function getSheet(name,range=""){if(!C.spreadsheetId||C.spreadsheetId.startsWith("VNESI_"))throw Error("ID ni nastavljen.");const url=`https://docs.google.com/spreadsheets/d/${C.spreadsheetId}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(name)}${range?`&range=${encodeURIComponent(range)}`:""}`;const r=await fetch(url);if(!r.ok)throw Error(`Napaka ${r.status}`);return parseGviz(await r.text())}
async function loadData(){
 const [s,m,t,e,n]=await Promise.all([getSheet(C.sheets.standings,"A4:K14"),getSheet(C.sheets.matches,"A4:P104"),getSheet(C.sheets.tournaments,"A4:H24"),getSheet(C.sheets.teams,"A4:F14"),getSheet(C.sheets.settings,"A4:B12")]);
 state.standings=s.filter(r=>val(r,"Ekipa")).map(r=>({place:num(val(r,"Mesto")),team:val(r,"Ekipa"),played:num(val(r,"Tekme")),wins:num(val(r,"Zmage")),losses:num(val(r,"Porazi")),points:num(val(r,"Točke")),setsFor:num(val(r,"Nizi +")),setsAgainst:num(val(r,"Nizi -")),scoreFor:num(val(r,"Točke +")),scoreAgainst:num(val(r,"Točke -")),ratio:num(val(r,"Količnik"))}));
 state.matches=m.filter(r=>val(r,"Domači")&&val(r,"Gostje")).map(r=>({tournament:val(r,"Turnir"),date:dateText(val(r,"Datum")),time:val(r,"Čas"),court:val(r,"Igrišče"),home:val(r,"Domači"),away:val(r,"Gostje"),result:val(r,"Rezultat"),sets:[[val(r,"1. niz D"),val(r,"1. niz G")],[val(r,"2. niz D"),val(r,"2. niz G")],[val(r,"3. niz D"),val(r,"3. niz G")]].filter(x=>x[0]!==""&&x[1]!=="" ).map(x=>`${x[0]}:${x[1]}`),status:val(r,"Status")}));
 state.tournaments=t.filter(r=>val(r,"Naziv turnirja")).map(r=>({name:val(r,"Naziv turnirja"),date:dateText(val(r,"Datum")),host:val(r,"Gostitelj"),place:val(r,"Kraj"),hall:val(r,"Dvorana"),status:val(r,"Status"),note:val(r,"Opomba")}));
 state.teams=e.filter(r=>val(r,"Ime ekipe")).map(r=>({name:val(r,"Ime ekipe"),place:val(r,"Kraj"),abbr:val(r,"Kratica"),color:val(r,"Klubska barva","Barva"),logo:val(r,"LOGOTIP / URL","Logotip / URL")}));
 const sr=n.find(r=>val(r,"Nastavitev")==="Sezona");if(sr)state.season=val(sr,"Vrednost")||state.season;
}
const tourNo=v=>/zaključni/i.test(String(v))?7:Number(String(v).match(/\d+/)?.[0]||0);
const tourName=n=>n===7?"7. turnir – Zaključni turnir":`${n}. turnir`;
const finished=m=>String(m.status).trim().toLowerCase()==="končana" && /^(3\s*:\s*0|2\s*:\s*1|1\s*:\s*2|0\s*:\s*3)$/.test(String(m.result).trim());
const regular=()=>state.matches.filter(m=>tourNo(m.tournament)<=6);
const finalMatches=()=>state.matches.filter(m=>tourNo(m.tournament)===7);
const regularReady=()=>state.teams.length===8 && regular().length===28 && regular().every(finished) && new Set(regular().map(m=>[m.home,m.away].sort().join("|"))).size===28 && state.teams.every(t=>regular().filter(m=>m.home===t.name||m.away===t.name).length===7);
const blankStats=team=>({team,played:0,wins:0,losses:0,points:0,setsFor:0,setsAgainst:0,scoreFor:0,scoreAgainst:0,ratio:0});
function stats(names,matches){
 const rows=names.map(blankStats), by=new Map(rows.map(r=>[r.team,r]));
 for(const m of matches.filter(finished)){
  const h=by.get(m.home),a=by.get(m.away);if(!h||!a||h===a)continue;
  const [x,y]=m.result.split(":").map(Number);h.played++;a.played++;h.wins+=+(x>y);a.wins+=+(y>x);h.losses+=+(x<y);a.losses+=+(y<x);
  h.setsFor+=x;h.setsAgainst+=y;a.setsFor+=y;a.setsAgainst+=x;
  h.points+=x;a.points+=y;
  for(const s of m.sets){const [u,v]=s.split(":").map(Number);h.scoreFor+=u;h.scoreAgainst+=v;a.scoreFor+=v;a.scoreAgainst+=u;}
 }
 for(const r of rows)r.ratio=r.scoreAgainst?r.scoreFor/r.scoreAgainst:0;
 return rows.sort(compareStats);
}
function compareStats(a,b){return b.wins-a.wins||b.points-a.points||b.ratio-a.ratio;}
const pairs=[[1,4],[5,8],[2,3],[6,7],[1,3],[5,7],[2,4],[6,8],[3,4],[7,8],[1,2],[5,6]];
function prepareCompetition(){
 state.tournaments=state.tournaments.filter(t=>tourNo(t.name)>=1&&tourNo(t.name)<=7).sort((a,b)=>tourNo(a.name)-tourNo(b.name));
 state.tournaments.forEach(t=>{t.name=tourName(tourNo(t.name))});
 if(!state.tournaments.some(t=>tourNo(t.name)===7))state.tournaments.push({name:tourName(7),status:"Načrtovan",date:""});
 const source=state.matches.filter(m=>tourNo(m.tournament)>=1&&tourNo(m.tournament)<=7);
 const rawFinal=source.filter(m=>tourNo(m.tournament)===7);
 state.matches=source.filter(m=>tourNo(m.tournament)<=6).map(m=>({...m,tournament:tourName(tourNo(m.tournament))})).sort((a,b)=>tourNo(a.tournament)-tourNo(b.tournament));
 // Keep the existing source table unless it includes matches outside the regular part.
 const calculated=stats(state.teams.map(t=>t.name),regular());
 if(state.standings.length!==state.teams.length || calculated.some(r=>state.standings.find(s=>s.team===r.team)?.played!==r.played))state.standings=calculated.map((r,i)=>({...r,place:i+1}));
 state.standings.sort((a,b)=>a.place-b.place);
 const ready=regularReady()&&state.standings.length===8&&new Set(state.standings.map(r=>r.place)).size===8&&state.standings.every(r=>state.teams.some(t=>t.name===r.team));
 state.finalSeeded=ready;
 const seed=n=>ready?state.standings[n-1].team:`${n}. mesto rednega dela`;
 const ft=state.tournaments.find(t=>tourNo(t.name)===7);
 const used=new Set();
 pairs.forEach(([a,b],i)=>{
  const home=seed(a),away=seed(b);
  const slot=(s,n)=>new RegExp(`^${n}\\.?(?:\\s*mesto(?:\\s*rednega dela)?)?$`,"i").test(String(s).trim());
  const match=rawFinal.find(m=>!used.has(m)&&((ready&&m.home===home&&m.away===away)||(slot(m.home,a)&&slot(m.away,b))));
  const reverse=rawFinal.find(m=>!used.has(m)&&((ready&&m.home===away&&m.away===home)||(slot(m.home,b)&&slot(m.away,a))));
  const existing=match||reverse;if(existing)used.add(existing);
  const swap=!match&&!!reverse;
  state.matches.push({tournament:tourName(7),date:existing?.date||ft.date,time:existing?.time||"",court:existing?.court||String(i%2+1),home,away,group:a<=4?"A":"B",result:ready&&existing?.result?(swap?String(existing.result).split(":").reverse().join(":"):existing.result):"",sets:ready&&existing?(swap?existing.sets.map(s=>s.split(":").reverse().join(":")):existing.sets):[],status:ready&&existing?existing.status:"Načrtovana"});
 });
 state.unmatchedFinal=rawFinal.filter(m=>!used.has(m)).length;
}
function renderFinal(){
 const groups=document.getElementById("finalGroups"),ranking=document.getElementById("finalRanking"),notice=document.getElementById("finalNotice");
 const all=[];let complete=state.finalSeeded;
 groups.innerHTML=["A","B"].map((g,i)=>{
  const names=state.finalSeeded?state.standings.slice(i*4,i*4+4).map(r=>r.team):Array.from({length:4},(_,k)=>`${i*4+k+1}. mesto rednega dela`);
  const matches=finalMatches().filter(m=>m.group===g),rows=stats(names,matches);
  const tied=rows.some((r,k)=>k>0&&compareStats(rows[k-1],r)===0);
  const validScores=matches.every(m=>finished(m)&&m.sets.length===3&&m.sets.every(s=>/^\d+:\d+$/.test(s)));
  const done=state.finalSeeded&&matches.length===6&&validScores&&!tied;
  complete=complete&&done;all.push(...(done?rows.map(r=>r.team):Array(4).fill(null)));
  return `<article class="panel"><h3>Skupina ${g} – mesta ${i*4+1}–${i*4+4}</h3><p class="fine-print">${matches.filter(finished).length}/6 tekem${tied&&matches.every(finished)?" · Izenačenje – potrebna odločitev":""}</p><div class="table-scroll"><table><thead><tr><th>Ekipa</th><th>T</th><th>Z</th><th>Toč</th><th>K</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.team)}</td><td>${r.played}</td><td>${r.wins}</td><td>${r.points}</td><td>${r.ratio.toFixed(3)}</td></tr>`).join("")}</tbody></table></div></article>`;
 }).join("");
 if(state.unmatchedFinal)complete=false;
 ranking.innerHTML=Array.from({length:8},(_,i)=>`<div class="mini-row"><span class="rank-medal">${medal(i+1)}</span>${complete?`<button class="mini-team" data-team="${esc(all[i])}">${logoHTML(all[i],"mini-logo")} ${esc(all[i])}</button>`:"<span>Ekipa še ni določena</span>"}</div>`).join("");
 notice.textContent=state.unmatchedFinal?"Nekatere tekme zaključnega turnirja se ne ujemajo z razporedom – preverite SLMO Center.":complete?"Zaključni turnir je končan.":state.finalSeeded?"Končne uvrstitve bodo objavljene po vseh 12 tekmah in razrešitvi morebitnih izenačenj.":"Skupini bosta določeni po vseh 28 tekmah rednega dela.";
 document.getElementById("finalSummary").textContent=complete?"Končne uvrstitve so znane":`${finalMatches().filter(finished).length} / 12 tekem`;
}
const findTeam=name=>state.teams.find(t=>t.name===name)||{name,place:"",abbr:String(name).slice(0,3)};
const standingFor=name=>state.standings.find(s=>s.team===name)||{place:"–",played:0,wins:0,losses:0,points:0,setsFor:0,setsAgainst:0,scoreFor:0,scoreAgainst:0,ratio:0};
const initialsFor=name=>{
  const t=findTeam(name);
  return String(t.abbr||name||"???").trim().slice(0,3).toUpperCase();
};
const logoHTML=(name,cls="team-inline-logo")=>{
  const t=findTeam(name);
  return t.logo
    ? `<img class="${cls}" src="${esc(t.logo)}" alt="Logotip ${esc(name)}" loading="lazy" onerror="this.outerHTML='<span class=&quot;team-inline-initials&quot;>${esc(initialsFor(name))}</span>'">`
    : `<span class="${cls.replace("logo","initials")}">${esc(initialsFor(name))}</span>`;
};

const teamMatches=name=>state.matches.filter(m=>m.home===name||m.away===name);
function teamWon(m,name){if(!m.result)return false;const [a,b]=m.result.split(":").map(Number);return m.home===name?a>b:b>a}
function formScore(name){
  return teamMatches(name).filter(m=>m.status==="Končana").slice(-5).reduce((sum,m,i)=>sum+(teamWon(m,name)?2:0)+(i/100),0);
}
function bestFormTeam(){
  return state.teams.slice().sort((a,b)=>formScore(b.name)-formScore(a.name))[0]||null;
}
function nextMatchFor(name){
  return teamMatches(name).find(m=>m.status!=="Končana")||null;
}
function render(){
 document.querySelectorAll("[data-season]").forEach(x=>x.textContent=state.season);
 document.getElementById("teamCount").textContent=state.teams.length;
 const upcoming=state.tournaments.filter(t=>{const ms=state.matches.filter(m=>m.tournament===t.name);return !ms.length||!ms.every(finished)});
 const first=upcoming[0],next=first?upcoming.filter(t=>t===first||(first.date&&t.date===first.date)):[];
 document.getElementById("nextLabel").textContent=next.length===1?"Naslednji turnir":"Naslednji turnirji";
 document.getElementById("nextTournaments").innerHTML=next.length?`<strong>${esc(first.date||"Datum še ni določen")}</strong>`+next.map(t=>`<button class="value-link next-tour" data-tournament="${esc(t.name)}">${esc(t.name)}${t.place?` · ${esc(t.place)}`:""}</button>`).join(""):"Vsi turnirji zaključeni";
 const played=regular().filter(finished).length;document.getElementById("playedCount").textContent=`${played} / 28`;document.getElementById("playedProgress").value=played;
 renderFinal();
 renderHome();renderStandings();buildFilter();renderResults();renderTournaments();renderTeams();
 const ds=document.getElementById("dataStatus");ds.textContent="Povezano z Google Preglednicami";ds.className="status-pill live";
}
function renderHome(){
 document.getElementById("homeStandings").innerHTML=state.standings.slice(0,5).map(r=>`<div class="mini-row"><span class="rank-medal">${medal(r.place)}</span><button class="mini-team" data-team="${esc(r.team)}">${logoHTML(r.team,"mini-logo")}<span>${esc(r.team)}</span></button><span class="mini-points">${r.points} toč.</span></div>`).join("")||'<p class="empty">Lestvica še ni na voljo.</p>';
 document.getElementById("homeResults").innerHTML=state.matches.filter(m=>m.status==="Končana").slice(-5).reverse().map(m=>`<div class="home-result"><span class="team-inline">${logoHTML(m.home)}<span>${esc(m.home)}</span></span><strong>${esc(m.result)}</strong><span class="team-inline" style="justify-content:flex-end"><span>${esc(m.away)}</span>${logoHTML(m.away)}</span></div>`).join("")||'<p class="empty">Tekme še niso odigrane.</p>';
}
function renderStandings(){
 document.getElementById("standingsBody").innerHTML=state.standings.map(r=>`<tr><td>${medal(r.place)}</td><td><button class="standing-team" data-team="${esc(r.team)}">${logoHTML(r.team)}<span>${esc(r.team)}</span></button></td><td>${r.played}</td><td>${r.wins}</td><td>${r.losses}</td><td><strong>${r.points}</strong></td><td>${r.setsFor}</td><td>${r.setsAgainst}</td><td>${r.scoreFor}</td><td>${r.scoreAgainst}</td><td>${Number(r.ratio).toFixed(3)}</td></tr>`).join("");
}
function renderResults(){
 const f=document.getElementById("tournamentFilter").value,data=state.matches.filter(m=>!f||m.tournament===f);
 const grid=document.getElementById("resultsGrid");grid.innerHTML="";if(!data.length){grid.innerHTML='<p class="empty">Rezultati še niso objavljeni.</p>';return}
 data.forEach(m=>{const n=document.getElementById("resultTemplate").content.cloneNode(true);const tb=n.querySelector(".match-tournament");tb.textContent=m.tournament+(m.group?` · Skupina ${m.group}`:"");tb.dataset.tournament=m.tournament;n.querySelector("time").textContent=[m.date,m.time,m.court?`Igrišče ${m.court}`:""].filter(Boolean).join(" · ");const h=n.querySelector(".home-team"),a=n.querySelector(".away-team");h.innerHTML=`<span class="match-team-visual">${logoHTML(m.home,"match-team-logo")}<span>${esc(m.home)}</span></span>`;if(state.teams.some(t=>t.name===m.home))h.dataset.team=m.home;else h.disabled=true;
a.innerHTML=`<span class="match-team-visual away"><span>${esc(m.away)}</span>${logoHTML(m.away,"match-team-logo")}</span>`;if(state.teams.some(t=>t.name===m.away))a.dataset.team=m.away;else a.disabled=true;n.querySelector(".match-score").textContent=m.result||"–";n.querySelector(".set-scores").innerHTML=m.sets.map(s=>`<span>${esc(s)}</span>`).join("");const status=n.querySelector(".match-status");status.textContent=m.status;status.classList.toggle("pending",m.status!=="Končana");grid.appendChild(n)});
}
function renderTournaments(){
 const g=document.getElementById("tournamentsGrid");g.innerHTML=state.tournaments.length?state.tournaments.map(t=>`<button class="tournament-card" data-tournament="${esc(t.name)}"><span class="badge">${esc(t.status||"Načrtovan")}</span><h3>${esc(t.name)}</h3><p><strong>${esc(t.date||"Datum še ni določen")}</strong></p><p>${t.host?`Gostitelj: ${esc(t.host)}`:"Gostitelj še ni določen"}</p><p>${esc([t.hall,t.place].filter(Boolean).join(", "))}</p></button>`).join(""):'<p class="empty">Turnirji še niso vpisani.</p>';
}
function renderTeams(){
 const g=document.getElementById("teamsGrid");g.innerHTML=state.teams.length?state.teams.map(t=>`<button class="team-card" data-team="${esc(t.name)}">${t.logo?`<img class="team-logo" src="${esc(t.logo)}" alt="">`:`<div class="team-initials">${esc((t.abbr||t.name.slice(0,3)).toUpperCase())}</div>`}<div class="team-card-copy"><h3>${esc(t.name)}</h3><p>${esc(t.place||"")}</p></div></button>`).join(""):'<p class="empty">Ekipe še niso vpisane.</p>';
}
function buildFilter(){const s=document.getElementById("tournamentFilter"),old=s.value,n=[...new Set(state.matches.map(m=>m.tournament).filter(Boolean))];s.innerHTML='<option value="">Vsi turnirji</option>'+n.map(x=>`<option>${esc(x)}</option>`).join("");s.value=n.includes(old)?old:""}
function openTeam(name){
 const t=findTeam(name),s=standingFor(name),matches=teamMatches(name),completed=matches.filter(m=>m.status==="Končana"),form=completed.slice(-5).map(m=>teamWon(m,name)),next=nextMatchFor(name);
 const rows=matches.slice().reverse().slice(0,10).map(m=>{const opp=m.home===name?m.away:m.home,won=m.status==="Končana"?teamWon(m,name):null;return `<div class="detail-match"><span>${esc(m.date)}</span><span class="team-inline">${logoHTML(opp)}<span>${esc(opp)}</span></span><strong class="result-outcome ${won===true?"outcome-win":won===false?"outcome-loss":""}">${esc(m.result||"–")}</strong><span class="right">${esc(m.sets.join(" · "))}</span></div>`}).join("")||'<p class="empty">Ni vpisanih tekem.</p>';
 const nextCard=next?`<div class="next-match-card"><span>Naslednja tekma</span><strong>${esc(next.home)} – ${esc(next.away)}</strong><small>${esc([next.tournament,next.date,next.time].filter(Boolean).join(" · "))}</small></div>`:`<div class="next-match-card"><span>Naslednja tekma</span><strong>Še ni določena</strong><small>Razpored bo objavljen naknadno.</small></div>`;
 document.getElementById("teamDetail").innerHTML=`<div class="detail-hero"><div class="detail-hero-inner">${t.logo?`<img class="detail-logo" src="${esc(t.logo)}" alt="">`:`<div class="detail-initials">${esc((t.abbr||name.slice(0,3)).toUpperCase())}</div>`}<div><span class="eyebrow">${s.place}. mesto</span><h2>${esc(name)}</h2><p>${esc(t.place||"")}</p></div></div></div><div class="detail-body"><div class="profile-stats"><div class="profile-stat"><span>Tekme</span><strong>${s.played}</strong></div><div class="profile-stat"><span>Zmage</span><strong>${s.wins}</strong></div><div class="profile-stat"><span>Porazi</span><strong>${s.losses}</strong></div><div class="profile-stat"><span>Točke</span><strong>${s.points}</strong></div><div class="profile-stat"><span>Nizi</span><strong>${s.setsFor}:${s.setsAgainst}</strong></div><div class="profile-stat"><span>Točke nizov</span><strong>${s.scoreFor}:${s.scoreAgainst}</strong></div><div class="profile-stat"><span>Količnik</span><strong>${Number(s.ratio).toFixed(3)}</strong></div><div class="profile-stat"><span>Uspešnost</span><strong>${s.played?Math.round((s.wins/s.played)*100):0}%</strong></div></div><div class="profile-highlight"><div class="profile-panel"><h3>Forma zadnjih tekem</h3><div class="form-strip">${form.map(w=>`<span class="form-dot ${w?"form-win":"form-loss"}">${w?"Z":"P"}</span>`).join("")||"–"}</div><p class="fine-print">Z = zmaga, P = poraz</p></div>${nextCard}</div><h3>Zadnje tekme</h3>${rows}</div>`;
 document.getElementById("teamDialog").showModal();
}
function openTournament(name){
 const t=state.tournaments.find(x=>x.name===name)||{name},matches=state.matches.filter(m=>m.tournament===name);
 const cards=matches.map(m=>`<div class="compact-match"><div><span>${esc(m.home)}</span><strong>${esc(m.result||"–")}</strong><span>${esc(m.away)}</span></div><small>${esc(m.sets.join(" · "))}${m.time?` · ${esc(m.time)}`:""}</small></div>`).join("")||'<p class="empty">Razpored oziroma rezultati še niso vpisani.</p>';
 document.getElementById("tournamentDetail").innerHTML=`<div class="detail-hero"><span class="eyebrow">${esc(t.status||"Turnir")}</span><h2>${esc(t.name)}</h2><p>${esc([t.date,t.place].filter(Boolean).join(" · "))}</p></div><div class="detail-body"><div class="tournament-summary"><div class="summary-box"><span>Gostitelj</span><strong>${esc(t.host||"–")}</strong></div><div class="summary-box"><span>Dvorana</span><strong>${esc(t.hall||"–")}</strong></div><div class="summary-box"><span>Število tekem</span><strong>${matches.length}</strong></div></div><h3>Razpored in rezultati</h3><div class="tournament-matches">${cards}</div></div>`;
 document.getElementById("tournamentDialog").showModal();
}
document.addEventListener("click",e=>{const team=e.target.closest("[data-team]"),tour=e.target.closest("[data-tournament]");if(team)openTeam(team.dataset.team);if(tour)openTournament(tour.dataset.tournament);if(e.target.matches("[data-close-dialog]"))e.target.closest("dialog").close()});
document.getElementById("tournamentFilter").addEventListener("change",renderResults);
document.getElementById("menuButton").addEventListener("click",()=>{const n=document.getElementById("mainNav");n.classList.toggle("open");document.getElementById("menuButton").setAttribute("aria-expanded",n.classList.contains("open"))});
document.querySelectorAll(".main-nav a").forEach(a=>a.addEventListener("click",()=>document.getElementById("mainNav").classList.remove("open")));
(async()=>{try{await loadData();prepareCompetition();render()}catch(e){console.error(e);const d=document.getElementById("dataStatus");d.textContent="Povezava s podatki ni uspela";d.className="status-pill demo"}})();
