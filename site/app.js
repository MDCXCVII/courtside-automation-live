const POSITIONS = [
  ['lay-l','Korbleger links','lay',40,19],['lay-r','Korbleger rechts','lay',60,19],
  ['mid-l','Baseline links','mid',22,23],['mid-r','Baseline rechts','mid',78,23],
  ['mid-wing-l','Halblinks','mid',29,43],['mid-wing-r','Halbrechts','mid',71,43],['mid-top','Mitte','mid',50,43.5],
  ['three-l','Ecke links','three',10,11],['three-r','Ecke rechts','three',90,11],
  ['three-wing-l','Flügel links','three',19,57],['three-wing-r','Flügel rechts','three',81,57],['three-top','Dreier Mitte','three',50,65]
];
const EXTRAS = [['off-rebound','Off. Rebound'],['def-rebound','Def. Rebound'],['assist','Assist'],['steal','Steal'],['turnover','Turnover'],['foul','Foul']];
const KEY='courtside-v1';
const fresh=()=>({player:'',opponent:'',quarter:1,started:new Date().toISOString(),events:[],homeScore:null,awayScore:null,finished:false,board:{}});
let centerMode='mid';
let state=fresh(),archive=[];
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved&&saved.current&&Array.isArray(saved.current.events)){state=saved.current;archive=Array.isArray(saved.archive)?saved.archive:[];}}catch{}
let undoHistory=[];try{undoHistory=JSON.parse(localStorage.getItem(KEY)||'{}').undoHistory||[];}catch{}
let undoBaseline=structuredClone(state),restoringHistory=false;
const $=id=>document.getElementById(id);
if(!Array.isArray(state.roster)||!state.roster.length){state.roster=[{id:'player-1',name:state.player||'Justus',number:'12',photo:'',onCourt:true}];state.selectedPlayer='player-1';for(const e of state.events)e.playerId??='player-1';}
state.selectedPlayer??=state.roster[0].id;
const REAL_ROSTER=[
 {name:'Jonas',number:''},
 {name:'Emanuel',number:''},
 {name:'Nico',number:'5'},
 {name:'Adrain',number:'7'},
 {name:'Toni',number:'11'},
 {name:'Adam',number:'14'},
 {name:'Raphael',number:'8'},
 {name:'Santi',number:'4'},
 {name:'Gregor',number:'13'},
 {name:'Justus',number:'12'}
];
if(!state.realRosterSeedV1){
 const roster=Array.isArray(state.roster)?state.roster:[];
 const hasDemo=roster.some(p=>p.testPlayer||/^demo-/.test(p.id));
 if(hasDemo||roster.length<=1){
  const justus=roster.find(p=>p.name==='Justus'||p.number==='12');
  const justusId=justus?.id||'player-1';
  const justusPhoto=justus?.photo||'justus.png';
  state.roster=REAL_ROSTER.map((p,i)=>({id:p.name==='Justus'?justusId:'roster-'+p.name.toLowerCase(),name:p.name,number:p.number,photo:p.name==='Justus'?justusPhoto:'',onCourt:i<5,testPlayer:false}));
  const selected=state.roster.find(p=>p.onCourt)||state.roster[0];
  state.selectedPlayer=selected.id;
  state.player=selected.name;
  state.startingFive=state.roster.filter(p=>p.onCourt).map(p=>p.id);
 }
 state.realRosterSeedV1=true;
}
if(!state.cleanupA20261128){
 const idx=state.roster.findIndex(p=>p.name==='A'&&p.number==='7'&&!state.events.some(e=>e.playerId===p.id));
 if(idx>=0){const removed=state.roster.splice(idx,1)[0];if(state.selectedPlayer===removed.id)state.selectedPlayer=state.roster[0]?.id||'';if(Array.isArray(state.startingFive))state.startingFive=state.startingFive.filter(id=>id!==removed.id);}
 state.cleanupA20261128=true;
}
const AUTOMATION_NAME='SV Automation Leipzig 2';
function seedTeams(){
 const opp=(state.opponent||'').trim();
 const freshMatch=!state.events.length;
 const wurzen=/wurzen/i.test(opp);
 return (freshMatch||wurzen)
  ?{home:{name:'BBV 1950 Wurzen',logo:'wurzen.png'},away:{name:AUTOMATION_NAME,logo:'automation.svg'},trackedSide:'away'}
  :{home:{name:AUTOMATION_NAME,logo:'automation.svg'},away:{name:opp||'Gegner',logo:'leipzig.png'},trackedSide:'home'};
}
function ensureTeams(){
 if(!state.teams){const s=seedTeams();state.teams={home:s.home,away:s.away};state.trackedSide=s.trackedSide;}
 state.teams.home??={name:AUTOMATION_NAME,logo:'automation.svg'};
 state.teams.away??={name:state.opponent||'Gegner',logo:'leipzig.png'};
 if(state.trackedSide!=='home'&&state.trackedSide!=='away')state.trackedSide=state.teams.away?.name===AUTOMATION_NAME?'away':'home';
}
const trackedTeam=()=>state.teams[state.trackedSide];
const opponentSide=()=>state.trackedSide==='home'?'away':'home';
const opponentTeam=()=>state.teams[opponentSide()];
ensureTeams();
state.opponent=opponentTeam().name;
const selectedPlayer=()=>state.roster.find(p=>p.id===state.selectedPlayer)||state.roster[0];
const playerEvents=()=>state.events.filter(e=>e.playerId===selectedPlayer().id);
function historyKey(s){return JSON.stringify({events:s.events,roster:s.roster,board:s.board,homeScoreOffset:s.homeScoreOffset,awayScore:s.awayScore,quarter:s.quarter,finished:s.finished,opponent:s.opponent,clocks:s.clocks,playingTime:s.playingTime,timeAnchor:s.timeAnchor,lineupTime:s.lineupTime,timeSlices:s.timeSlices,playingTimeBase:s.playingTimeBase});}
function slimSnapshot(s){const copy=structuredClone(s);for(const side of ['home','away']){const team=copy.teams?.[side];if(team&&typeof team.logo==='string'&&team.logo.startsWith('data:'))team.logo=null;}for(const player of copy.roster||[]){if(typeof player.photo==='string'&&player.photo.startsWith('data:'))player.photo=null;}return copy;}
function persist(){if(!restoringHistory)settlePlayingTime();if(undoBaseline.started!==state.started){undoHistory=[];}else if(!restoringHistory&&historyKey(undoBaseline)!==historyKey(state))undoHistory.push(slimSnapshot(undoBaseline));if(undoHistory.length>80)undoHistory.shift();undoBaseline=structuredClone(state);try{localStorage.setItem(KEY,JSON.stringify({current:state,archive,undoHistory}));$('save-note').textContent='';}catch{$('save-note').textContent='Speicherung nicht möglich. Bitte Statistik exportieren.';}}
function count(type,spot){const events=playerEvents().filter(e=>e.type===type&&(!spot||e.spot===spot));return {attempts:events.length,made:events.filter(e=>e.made).length};}
const pct=c=>c.attempts?Math.round(c.made/c.attempts*100)+' %':'—';
function summary(game=state){let points=0;for(const e of game.events)if(e.made)points+=e.type==='three'?3:e.type==='ft'?1:['lay','mid'].includes(e.type)?2:0;return points;}
if(state.homeScoreOffset==null)state.homeScoreOffset=state.homeScore==null?0:state.homeScore-summary();
function opponentScore(){return (state.awayScore??0)+state.events.filter(e=>e.type==='opponent-score').reduce((n,e)=>n+e.points,0);}
function teamScore(){return Math.max(0,summary()+(state.homeScoreOffset||0));}
function scoreFor(side){return side===state.trackedSide?teamScore():opponentScore();}
function description(e){if(!e)return 'Bereit für den ersten Tip-off.';if(e.type==='substitution')return playerName(e.outId)+' raus → '+playerName(e.inId)+' rein';if(e.type==='opponent-score')return opponentTeam().name+' +'+e.points;if(e.type==='opponent-rebound')return 'Gegner '+(e.kind==='off'?'Off.':'Def.')+' Rebound';if(e.type==='score-correction')return 'Spielstandkorrektur '+signedPoints(e.points);const q=e.quarter===5?'OT':e.quarter+'. Viertel';const p=POSITIONS.find(p=>p[0]===e.spot);return q+' · '+(p?p[1]+': '+(e.made?'Treffer':'Fehlwurf'):e.type==='ft'?'Freiwurf: '+(e.made?'Treffer':'Fehlwurf'):EXTRAS.find(x=>x[0]===e.type)?.[1]||(e.type==='rebound'?'Rebound (alt, ungeteilt)':e.type));}
function add(type,made=false,spot=null){if(!canRecordAction())return;if(state.finished){toast('Zum Erfassen erst Spiel fortsetzen');return;}const event={id:crypto.randomUUID(),type,made,spot,playerId:selectedPlayer().id,quarter:state.quarter,time:new Date().toISOString(),gameTimeMs:clockRemaining(),lineup:currentLineup()};if(type==='assist'){const shot=[...state.events].reverse().find(e=>e.made&&['lay','mid','three'].includes(e.type)&&e.quarter===state.quarter);if(shot&&shot.playerId!==event.playerId&&Date.now()-Date.parse(shot.time)<=30000)event.assistFor=shot.id;}state.events.push(event);persist();render();toast(selectedPlayer().name+' · '+description(state.events.at(-1)));if(navigator.vibrate)navigator.vibrate(15);}
function render(){updateTeamColors();
 renderClock();if(document.getElementById('heatmap-layer'))renderHeatmap();renderRoster();applyHandedness();$('points').textContent=summary({events:playerEvents()});const field=playerEvents().filter(e=>['lay','mid','three'].includes(e.type));$('percentage').textContent=pct({attempts:field.length,made:field.filter(e=>e.made).length});
 $('shot-rows').replaceChildren();for(const [type,label] of [['lay','Korbleger'],['mid','Mitteldistanz'],['three','Dreier']]){const c=count(type);const row=document.createElement('div');row.className='shot-row';for(const text of [label,c.made+' / '+c.attempts,pct(c)]){const s=document.createElement('span');s.textContent=text;row.append(s);}$('shot-rows').append(row);}
 for(const p of POSITIONS){const c=p[0]==='mid-top'&&centerMode==='ft'?count('ft'):count(p[2],p[0]);$('count-'+p[0]).textContent=c.made+' / '+c.attempts;}
 $('result-label').textContent=state.finished?'ENDSTAND':'SPIELSTAND';$('finish').textContent=state.finished?'Spiel fortsetzen':'Spiel beenden';
 center.classList.toggle('free-throw-mode',centerMode==='ft');
 const tracked=trackedTeam(),opponent=opponentTeam();
 $('tracked-name').textContent=tracked.name||'Team';
 $('tracked-logo').src=tracked.logo||'automation.svg';
 $('opponent-logo').src=opponent.logo||'leipzig.png';
 $('tracked-logo').alt=(tracked.name||'Team')+' Logo';
 $('opponent-logo').alt=(opponent.name||'Gegner')+' Logo';
 $('team-roster').setAttribute('aria-label',(tracked.name||'Team')+' Kader und Starting Five');
 $('home-score').setAttribute('aria-label','Punkte '+(tracked.name||'Team'));
 $('away-score').setAttribute('aria-label','Punkte '+(opponent.name||'Gegner')+' plus eins');
 $('opponent-points').setAttribute('aria-label',(opponent.name||'Gegner')+' Wappen');
 $('opponent-name').textContent=opponent.name||'Gegner';
 syncBoardSides();
 for(const id of ['home-foul','away-foul','home-timeout','away-timeout']){$(id).textContent=boardValue(id);document.querySelector('[data-board="'+id+'"]').setAttribute('aria-label',(id.startsWith('home')?tracked.name:opponent.name||'Gegner')+' '+(id.includes('foul')?'Teamfouls':'Timeouts')+' plus eins');}
 if(document.activeElement!==$('home-score'))$('home-score').value=teamScore();$('away-score').textContent=opponentScore();
 document.querySelectorAll('[data-center-mode]').forEach(b=>{const active=b.dataset.centerMode===centerMode;b.classList.toggle('active',active);b.setAttribute('aria-pressed',active);});
 document.querySelectorAll('.center-spot .spot-buttons button').forEach((b,i)=>b.setAttribute('aria-label',(centerMode==='ft'?'Freiwurf':'Mitte')+' '+(i===0?'Treffer':'Fehlwurf')));
 const ft=count('ft');$('ft-count').textContent=ft.made+' / '+ft.attempts+' · '+pct(ft);
 for(const [type] of EXTRAS)$('extra-'+type).textContent=statViewEvents().filter(e=>e.type===type).length;renderReboundCounts();
 document.querySelectorAll('[data-quarter]').forEach(b=>{b.classList.toggle('active',+b.dataset.quarter===state.quarter);b.setAttribute('aria-pressed',+b.dataset.quarter===state.quarter);});
 $('legacy-rebounds').textContent=state.events.some(e=>e.type==='rebound')?'Frühere ungeteilte Rebounds: '+state.events.filter(e=>e.type==='rebound').length:'';
 const last=state.events.at(-1);$('last').textContent=last?((last.type==='opponent-score'||last.type==='opponent-rebound')?description(last):(state.roster.find(p=>p.id===last.playerId)?.name||'Spieler')+' · '+description(last)):'-';$('undo').disabled=!state.events.length&&!undoHistory.length;
}
for(const [id,label,type,x,y] of POSITIONS){const spot=document.createElement('div');spot.className='spot';spot.style.left=x+'%';spot.style.top=y+'%';const title=document.createElement('span');title.className='spot-label';title.textContent=label;const group=document.createElement('div');group.className='spot-buttons';for(const made of [true,false]){const b=document.createElement('button');b.className=made?'hit':'miss';b.textContent=made?'✓':'×';b.setAttribute('aria-label',label+' '+(made?'Treffer':'Fehlwurf'));b.onclick=()=>add(type,made,id);group.append(b);}const counter=document.createElement('span');counter.className='spot-count';counter.id='count-'+id;spot.append(title,group,counter);$('spots').append(spot);}
const center=$('count-mid-top').parentElement;
center.classList.add('center-spot');center.classList.add('choice-closed');
center.querySelector('.spot-label').remove();
const modes=document.createElement('div');modes.className='center-modes';modes.setAttribute('role','group');modes.setAttribute('aria-label','Wurfart Mitte');
for(const [mode,label] of [['mid','2P'],['ft','FW']]){const b=document.createElement('button');b.textContent=label;b.setAttribute('aria-label',mode==='mid'?'Mitte: Zweipunktewurf wählen':'Mitte: Freiwurf wählen');b.title=mode==='mid'?'Zweipunktewurf':'Freiwurf';b.dataset.centerMode=mode;b.onclick=()=>{setCenterChoice(mode);};b.onpointerenter=e=>{if(e.pointerType==='mouse'&&!dragStart)setCenterChoice(mode);};modes.append(b);}center.prepend(modes);
center.querySelectorAll('.spot-buttons button').forEach((b,i)=>{b.onclick=()=>{add(centerMode,i===0,centerMode==='ft'?null:'mid-top');center.classList.add('choice-closed');};});
for(const [type,label] of EXTRAS){
 if(type==='off-rebound'||type==='def-rebound'){
  const wrap=document.createElement('div');wrap.className='extra rebound-extra';wrap.dataset.action=type;
  const b=document.createElement('button');b.type='button';b.className='rebound-main';b.setAttribute('aria-label',label+' hinzufügen');
  const n=document.createElement('strong');n.id='extra-'+type;
  const text=document.createElement('span');text.textContent='Rebound';
  const plus=document.createElement('small');plus.textContent='+';
  b.append(n,text,plus);b.onclick=()=>add(type,false,null);
  const sub=document.createElement('button');sub.type='button';sub.className='opponent-rebound';sub.dataset.opponentKind=type==='off-rebound'?'def':'off';
  const oppLabel=type==='off-rebound'?'Gegner holt den Defensiv-Rebound':'Gegner holt den Offensiv-Rebound';
  sub.setAttribute('aria-label',oppLabel);sub.title=oppLabel;sub.innerHTML='<span class="opp-count" id="'+(type==='off-rebound'?'opp-count-off':'opp-count-def')+'">0</span><span class="opp-x" aria-hidden="true">×</span>';sub.onclick=()=>addOpponentRebound(sub.dataset.opponentKind);
  wrap.append(b,sub);$('extras').append(wrap);
 }else{
  const b=document.createElement('button');b.className='extra';b.dataset.action=type;b.setAttribute('aria-label',label+' hinzufügen');const n=document.createElement('strong');n.id='extra-'+type;const text=document.createElement('span');text.textContent=label;const plus=document.createElement('small');plus.textContent='+';b.append(n,text,plus);b.addEventListener('click',()=>add(type,false,null));$('extras').append(b);
 }
}

document.querySelectorAll('[data-quarter]').forEach(b=>b.onclick=()=>{state.quarter=+b.dataset.quarter;persist();render();});
for(const [id,key] of [['home-score','homeScore']])$(id).addEventListener('input',()=>{const value=$(id).value;const score=value===''?null:Math.max(0,Math.min(999,Math.floor(Number(value)||0)));if(key==='homeScore'){const delta=(score??0)-teamScore();if(delta)state.events.push({id:crypto.randomUUID(),type:'score-correction',points:delta,quarter:state.quarter,gameTimeMs:clockRemaining(),time:new Date().toISOString()});state.homeScoreOffset=(score??0)-summary();}else state[key]=(score??0)-state.events.filter(e=>e.type==='opponent-score').reduce((n,e)=>n+e.points,0);persist();});
$('finish').onclick=()=>{pauseClock();state.finished=!state.finished;persist();render();};
$('undo').onclick=()=>{if(undoHistory.length){restoreSnapshot(undoHistory.pop());toast('Letzte Änderung zurückgenommen');}else if(state.events.length){rewindTo(state.events.at(-1).id,false);}};
let newLogoDraft={home:'',away:''},lastBoardSide=null;
function renderNewLogo(side){const img=$(side==='home'?'new-home-preview':'new-away-preview');const src=newLogoDraft[side];img.hidden=!src;if(src)img.src=src;}
async function readNewLogo(file,side){if(!file)return;if(!file.type.startsWith('image/')||file.size>12000000){toast('Bitte ein Bild bis 12 MB auswählen');return;}try{const bitmap=await createImageBitmap(file);const canvas=document.createElement('canvas');canvas.width=canvas.height=160;const ctx=canvas.getContext('2d');const pad=10,scale=Math.min((160-pad*2)/bitmap.width,(160-pad*2)/bitmap.height),w=bitmap.width*scale,h=bitmap.height*scale;ctx.clearRect(0,0,160,160);ctx.drawImage(bitmap,(160-w)/2,(160-h)/2,w,h);let url=canvas.toDataURL('image/webp',.9);if(!url.startsWith('data:image/webp'))url=canvas.toDataURL('image/png');newLogoDraft[side]=url;renderNewLogo(side);bitmap.close();}catch{toast('Bild konnte nicht gelesen werden');}}
$('new-home-logo').onchange=()=>readNewLogo($('new-home-logo').files[0],'home');
$('new-away-logo').onchange=()=>readNewLogo($('new-away-logo').files[0],'away');
function openNewGame(){const t=state.teams;$('new-home-name').value=t.home.name||'';$('new-away-name').value=t.away.name||'';newLogoDraft={home:t.home.logo||'',away:t.away.logo||''};renderNewLogo('home');renderNewLogo('away');const radio=document.querySelector('input[name="new-tracked-side"][value="'+state.trackedSide+'"]');if(radio)radio.checked=true;$('new-dialog').showModal();}
$('new').onclick=openNewGame;$('cancel-new').onclick=()=>$('new-dialog').close();
$('new-game-form').onsubmit=e=>{e.preventDefault();pauseClock();const homeName=$('new-home-name').value.trim(),awayName=$('new-away-name').value.trim();if(!homeName||!awayName){toast('Bitte Heim- und Gastteam eintragen');return;}const trackedSide=document.querySelector('input[name="new-tracked-side"]:checked')?.value||'home';const roster=structuredClone(state.roster),selected=state.selectedPlayer;archive.push(state);state=fresh();state.roster=roster;state.startingFive=roster.filter(p=>p.onCourt).map(p=>p.id);state.selectedPlayer=selected;state.teams={home:{name:homeName,logo:newLogoDraft.home||'automation.svg'},away:{name:awayName,logo:newLogoDraft.away||'leipzig.png'}};state.trackedSide=trackedSide;state.opponent=state.teams[trackedSide==='home'?'away':'home'].name;lastBoardSide=null;centerMode='mid';persist();render();$('new-dialog').close();openRoster();toast('Neues Spiel gestartet');};
const fsStart=$('fs-start');
const isAppFullscreen=()=>matchMedia('(display-mode: fullscreen)').matches;
function syncFsStart(){if(!fsStart)return;fsStart.hidden=!!document.fullscreenElement||isAppFullscreen()||!(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen);}
async function startFullscreen(){const el=document.documentElement;try{if(document.fullscreenElement)await document.exitFullscreen();else if(el.requestFullscreen)await el.requestFullscreen();else if(el.webkitRequestFullscreen)el.webkitRequestFullscreen();syncFsStart();}catch{toast('Vollbild nicht verfügbar – bitte App installieren');}}
if(fsStart)fsStart.onclick=startFullscreen;
syncFsStart();
matchMedia('(display-mode: fullscreen)').addEventListener?.('change',syncFsStart);
document.addEventListener('fullscreenchange',()=>{ $('fullscreen').setAttribute('aria-label',document.fullscreenElement?'Vollbild verlassen':'Vollbild'); syncFsStart(); });
document.addEventListener('webkitfullscreenchange',syncFsStart);
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{toast('Vollbild ist in dieser Ansicht nicht verfügbar');}};
function exportText(){
 const lines=['COURTSIDE · Spielstatistik',state.teams.home.name+' (Heim) – '+state.teams.away.name+' (Gast)',new Date(state.started).toLocaleDateString('de-DE')];
 for(const player of state.roster){const events=state.events.filter(e=>e.playerId===player.id);lines.push('',(player.number?'#'+player.number+' ':'')+player.name,'Punkte: '+summary({events}));
 for(const [type,label] of [['lay','Korbleger'],['mid','Mitteldistanz'],['three','Dreier'],['ft','Freiwürfe']]){const shots=events.filter(e=>e.type===type),c={made:shots.filter(e=>e.made).length,attempts:shots.length};lines.push(label+': '+c.made+'/'+c.attempts+' ('+pct(c)+')');}
 for(const [type,label] of EXTRAS)lines.push(label+': '+events.filter(e=>e.type===type).length);const rb=reboundMetrics();lines.push('Rebounds: Wir '+rb.total+' : '+rb.oppTotal+' · Off. wir '+rb.off+' / Gegner def '+rb.oppDef+' · Def. wir '+rb.def+' / Gegner off '+rb.oppOff+' · ORB% '+efficiencyPercent(rb.orb)+' · DRB% '+efficiencyPercent(rb.drb));
 for(const p of POSITIONS){const shots=events.filter(e=>e.type===p[2]&&e.spot===p[0]);lines.push(p[1]+': '+shots.filter(e=>e.made).length+'/'+shots.length);}
 }lines.push('', 'ANALYSE', 'Team: '+signedPoints(teamScore()-opponentScore())+' · eFG '+efficiencyPercent(shootingMetrics(state.events).efg)+' · TS '+efficiencyPercent(shootingMetrics(state.events).ts));for(const p of state.roster){const m=shootingMetrics(state.events.filter(e=>e.playerId===p.id));lines.push(playerName(p.id)+': '+formatMinutes(playerMinutes(p.id))+' · '+signedPoints(playerPlusMinus(p.id))+' · eFG '+efficiencyPercent(m.efg)+' · TS '+efficiencyPercent(m.ts));}for(const g of lineupReports()){const m=shootingMetrics(g.events);lines.push(g.players.map(playerName).join(' / ')+': '+formatMinutes(g.milliseconds)+' · '+signedPoints(g.plusMinus)+' · eFG '+efficiencyPercent(m.efg)+' · TS '+efficiencyPercent(m.ts));}lines.push('', 'SPIELBERICHT');for(let q=1;q<=5;q++){const events=reportEvents(q);if(!events.length)continue;lines.push(q===5?'Verlängerung':'Viertel '+q);for(const e of events){const linked=state.events.find(s=>s.id===e.assistFor);lines.push(reportTime(linked||e)+' · '+(e.playerId?playerName(e.playerId)+' · ':'')+description(e));}}return lines.join('\n');
}
const resultText=()=> (state.finished?'Endstand':'Spielstand')+': '+state.teams.home.name+' (Heim) '+scoreFor('home')+' : '+scoreFor('away')+' '+state.teams.away.name+' (Gast)'+'\nMannschaftsstand: Spielerpunkte plus Korrektur\n'+Object.entries(state.board||{}).map(([key,value])=>key+': '+value).join('\n')+'\n';
$('export').onclick=()=>{if(window.Android?.share){window.Android.share(resultText()+exportText());return;}settlePlayingTime();persist();const data={summary:resultText()+exportText(),analytics:{rebounds:reboundMetrics(),team:shootingMetrics(state.events),players:state.roster.map(p=>({id:p.id,minutesMs:playerMinutes(p.id),plusMinus:playerPlusMinus(p.id),...shootingMetrics(state.events.filter(e=>e.playerId===p.id))})),lineups:lineupReports().map(g=>({...g,events:undefined,...shootingMetrics(g.events)}))},current:state,archive};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='courtside-'+state.started.slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Statistik und Spielarchiv exportiert');};
let toastTimer;function toast(text){$('toast').textContent=text;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),1700);}
// Rotate the court coordinates, while all controls stay upright.
for(const p of POSITIONS){const spot=$('count-'+p[0]).parentElement;spot.style.left=(p[4]/2)+'%';spot.style.top=(100-p[3])+'%';}
function fitCourt(){const area=document.querySelector('.court-space');const width=Math.min(area.clientWidth,area.clientHeight*1100/700);$('court').style.width=width+'px';$('court').style.height=width*700/1100+'px';$('court').classList.toggle('compact-court',width<1000||width*700/1100<550);}
new ResizeObserver(fitCourt).observe(document.querySelector('.court-space'));
function syncBoardSides(){
 if(lastBoardSide===state.trackedSide)return;
 lastBoardSide=state.trackedSide;
 const teams=document.querySelector('.board-teams'),counters=document.querySelector('.board-counters');
 const tracked=document.getElementById('tracked-team'),opponent=document.getElementById('opponent-team'),middle=document.getElementById('game-clock')||document.getElementById('score-separator');
 if(teams&&tracked&&opponent&&middle)teams.append(...(state.trackedSide==='away'?[opponent,middle,tracked]:[tracked,middle,opponent]));
 if(counters){const order=state.trackedSide==='away'?['away-foul','away-timeout','home-foul','home-timeout']:['home-foul','home-timeout','away-foul','away-timeout'];for(const id of order){const button=counters.querySelector('[data-board="'+id+'"]');if(button)counters.append(button);}}
}
function boardKey(id){return id.includes('foul')?id+'-q'+state.quarter:id;}
function boardValue(id){return (state.board?.[boardKey(id)]||0)+(id==='home-foul'?state.events.filter(e=>e.type==='foul'&&e.quarter===state.quarter).length:0);}
let editingCounter=null;
document.querySelectorAll('[data-board]').forEach(b=>b.onclick=()=>{editingCounter=b.dataset.board;changeCounter(1);});
function changeCounter(delta){if(!canRecordAction())return;if(state.finished){toast('Zum Ändern erst Spiel fortsetzen');return;}state.board??={};const key=boardKey(editingCounter);state.board[key]=Math.max(0,(state.board[key]||0)+delta);if(delta>0&&editingCounter.includes('timeout')){const clock=currentClock();clock.remaining=clockRemaining(clock);clock.running=false;clock.deadline=null;}persist();render();$('counter-value').textContent=boardValue(editingCounter);}
$('counter-plus').onclick=()=>changeCounter(1);$('counter-minus').onclick=()=>changeCounter(-1);$('counter-close').onclick=()=>$('counter-dialog').close();

let clockSettings={period:10,ot:5};try{clockSettings={...clockSettings,...JSON.parse(localStorage.getItem('courtside-clock-settings')||'{}')};}catch{}
let timeDisplay='active';try{timeDisplay=localStorage.getItem('courtside-time-display')||'active';}catch{}
let playerDisplay='jersey';try{playerDisplay=localStorage.getItem('courtside-player-display')||'jersey';}catch{}
let showNames=true;try{showNames=localStorage.getItem('courtside-show-names')!=='0';}catch{}
let showPoints=true;try{showPoints=localStorage.getItem('courtside-show-points')!=='0';}catch{}
let teamColors={primary:'#1e2f8f',secondary:'#ffffff'};let lastColorLogo=null;
function applyTeamColors(colors){teamColors=colors;const court=$('court');if(court){court.style.setProperty('--jersey-primary',colors.primary);court.style.setProperty('--jersey-secondary',colors.secondary);}}
function updateTeamColors(){const logo=trackedTeam()?.logo;if(!logo||logo===lastColorLogo)return;lastColorLogo=logo;const img=new Image();img.onload=()=>{try{const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.clearRect(0,0,64,64);ctx.drawImage(img,0,0,64,64);const data=ctx.getImageData(0,0,64,64).data;const map=new Map();for(let i=0;i<data.length;i+=4){const a=data[i+3];if(a<120)continue;const r=data[i],g=data[i+1],b=data[i+2];const max=Math.max(r,g,b),min=Math.min(r,g,b),sat=max-min,lum=(r+g+b)/3;if(lum>248&&sat<10)continue;const key=(r>>4)+','+(g>>4)+','+(b>>4);const e=map.get(key)||{n:0,r:0,g:0,b:0};e.n++;e.r+=r;e.g+=g;e.b+=b;map.set(key,e);}const cols=[...map.values()].map(e=>{const r=e.r/e.n,g=e.g/e.n,b=e.b/e.n;return {n:e.n,r,g,b,sat:Math.max(r,g,b)-Math.min(r,g,b),lum:(r+g+b)/3};}).sort((a,b)=>b.n-a.n);const colored=cols.filter(c=>c.sat>18&&c.lum<230);const dark=cols.filter(c=>c.lum<190);const primary=colored[0]||dark[0]||cols[0];if(!primary)return;const light=primary.lum>180?(cols.filter(c=>c.lum<120).sort((a,b)=>b.n-a.n)[0]||{r:0,g:0,b:0}):(cols.filter(c=>c.lum>195&&c.lum-primary.lum>45).sort((a,b)=>b.n-a.n)[0]||{r:255,g:255,b:255});const hex=c=>'#'+[c.r,c.g,c.b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');applyTeamColors({primary:hex(primary),secondary:hex(light)});}catch{}};img.onerror=()=>{};img.src=logo;}
function settlePlayingTime(){const c=currentClock(),remaining=clockRemaining(c),anchor=state.timeAnchor;state.playingTime??={};if(anchor&&anchor.quarter===state.quarter){const elapsed=Math.max(0,anchor.remaining-remaining);for(const id of anchor.players)state.playingTime[id]=(state.playingTime[id]||0)+elapsed;if(elapsed>0){state.lineupTime??={};const key=lineupKey(anchor.players);state.lineupTime[key]=(state.lineupTime[key]||0)+elapsed;state.timeSlices??=[];state.timeSlices.push({quarter:state.quarter,from:anchor.remaining,to:remaining,players:[...anchor.players],eventCount:state.events.length});}}c.remaining=remaining;state.timeAnchor=c.running?{quarter:state.quarter,remaining,players:state.roster.filter(p=>p.onCourt).map(p=>p.id)}:null;}
function playerMinutes(id){const anchor=state.timeAnchor;let ms=state.playingTime?.[id]||0;if(anchor&&anchor.quarter===state.quarter&&anchor.players.includes(id))ms+=Math.max(0,anchor.remaining-clockRemaining());return ms;}
function formatMinutes(ms){const seconds=Math.floor(ms/1000);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}
function currentClock(){state.clocks??={};return state.clocks[state.quarter]??=( {remaining:(state.quarter===5?clockSettings.ot:clockSettings.period)*60000,running:false,deadline:null} );}
function clockRemaining(c=currentClock()){return c.running?Math.max(0,c.deadline-Date.now()):c.remaining;}
function pauseClock(){const c=currentClock();c.remaining=clockRemaining(c);c.running=false;c.deadline=null;persist();renderClock();}
function expireQuarter(){settlePlayingTime();const c=currentClock();if(c.expired)return false;c.remaining=0;c.running=false;c.deadline=null;c.expired=true;const ended=state.quarter;if(ended<4){state.quarter=ended+1;currentClock();}persist();toast(ended<4?'Viertel '+ended+' beendet · Q'+state.quarter+' bereit – Uhr per Tap starten':ended===4?'Q4 beendet · Spiel beenden oder OT wählen':'Verlängerung beendet');if(navigator.vibrate)navigator.vibrate([150,100,150]);return true;}
function canRecordAction(){const c=currentClock();if(c.expired||clockRemaining(c)<=0){if(!c.expired&&expireQuarter())render();toast('Keine Erfassung im abgelaufenen Viertel');return false;}return true;}
function renderClock(){let c=currentClock();if(!state.finished&&!c.expired&&clockRemaining(c)<=0){if(expireQuarter()){render();return;}}c=currentClock();const remaining=clockRemaining(c),seconds=Math.ceil(remaining/1000);$('clock-time').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');$('clock-state').textContent=c.expired?'Ende':c.running?'Ⅱ':'▶';$('game-clock').classList.toggle('running',c.running);$('game-clock').classList.toggle('expired',remaining===0);$('game-clock').setAttribute('aria-label','Spieluhr '+$('clock-time').textContent+(c.expired?' Viertel beendet':c.running?' pausieren':' starten'));$('game-clock').setAttribute('aria-pressed',c.running);}
$('game-clock').onclick=()=>{if(state.finished){toast('Zum Starten erst Spiel fortsetzen');return;}const c=currentClock();if(c.running)pauseClock();else if(c.remaining>0){c.deadline=Date.now()+c.remaining;c.running=true;persist();renderClock();}else toast(state.quarter===4?'Spiel beenden oder OT wählen':'Dieses Viertel ist beendet');};
// Beim Viertelwechsel die vorherige Uhr anhalten; jede Periode behält ihre Restzeit.
document.querySelectorAll('[data-quarter]').forEach(b=>b.onclick=()=>{pauseClock();state.quarter=+b.dataset.quarter;persist();render();});
$('settings-button').onclick=()=>{$('period-minutes').value=clockSettings.period;$('ot-minutes').value=clockSettings.ot;$('settings-dialog').showModal();};
$('close-settings').onclick=()=>$('settings-dialog').close();
$('clock-settings').onsubmit=e=>{e.preventDefault();pauseClock();const oldDuration=(state.quarter===5?clockSettings.ot:clockSettings.period)*60000;const c=currentClock();clockSettings={period:Number($('period-minutes').value),ot:Number($('ot-minutes').value)};localStorage.setItem('courtside-clock-settings',JSON.stringify(clockSettings));const newDuration=(state.quarter===5?clockSettings.ot:clockSettings.period)*60000;if(!c.expired)c.remaining=Math.max(0,newDuration-(oldDuration-c.remaining));persist();renderClock();$('settings-dialog').close();};
$('reset-clock').onclick=()=>{if(currentClock().expired){toast('Ein abgelaufenes Viertel bleibt abgeschlossen');return;}pauseClock();currentClock().remaining=(state.quarter===5?clockSettings.ot:clockSettings.period)*60000;persist();renderClock();$('settings-dialog').close();};
const timeBlock=document.createElement('label');timeBlock.className='time-display';timeBlock.innerHTML='<span>Spielzeiten auf den Spielerkarten</span><select id="time-display"><option value="off">Aus</option><option value="active">Nur aktiver Spieler</option><option value="all">Alle</option></select>';$('settings-dialog').insertBefore(timeBlock,$('close-settings'));$('time-display').value=timeDisplay;$('time-display').onchange=()=>{timeDisplay=$('time-display').value;localStorage.setItem('courtside-time-display',timeDisplay);render();};
const displayBlock=document.createElement('label');displayBlock.className='player-display';displayBlock.innerHTML='<span>Spielerkarten</span><select id="player-display"><option value="jersey">Trikot mit Nummer</option><option value="photo-jersey">Foto / Trikot</option><option value="photo-circle">Foto / Kreis</option><option value="number">Nur Nummer</option></select><small class="dialog-note">Fotos im Kader hinterlegen.</small>';$('settings-dialog').insertBefore(displayBlock,$('close-settings'));$('player-display').value=playerDisplay;$('player-display').onchange=()=>{playerDisplay=$('player-display').value;localStorage.setItem('courtside-player-display',playerDisplay);render();};
const namesBlock=document.createElement('label');namesBlock.className='names-toggle';namesBlock.innerHTML='<input id="show-names" type="checkbox"> Namen auf den Karten anzeigen';$('settings-dialog').insertBefore(namesBlock,$('close-settings'));$('show-names').checked=showNames;$('show-names').onchange=()=>{showNames=$('show-names').checked;localStorage.setItem('courtside-show-names',showNames?'1':'0');render();};
const pointsBlock=document.createElement('label');pointsBlock.className='names-toggle';pointsBlock.innerHTML='<input id="show-points" type="checkbox"> Punkte auf den Karten anzeigen';$('settings-dialog').insertBefore(pointsBlock,$('close-settings'));$('show-points').checked=showPoints;$('show-points').onchange=()=>{showPoints=$('show-points').checked;localStorage.setItem('courtside-show-points',showPoints?'1':'0');render();};
const importWrap=document.createElement('div');importWrap.className='import-row';importWrap.innerHTML='<h3>Spielstand importieren</h3><p class="dialog-note">Ersetzt aktuellen Spielstand und Archiv durch eine Courtside-JSON-Datei.</p><label class="file-label">Courtside-Export auswählen<input id="import-game-file" type="file" accept=".json,application/json"></label>';$('settings-dialog').insertBefore(importWrap,$('close-settings'));
$('import-game-file').onchange=async()=>{const file=$('import-game-file').files[0];if(!file)return;try{const data=JSON.parse(await file.text());const current=data.current&&Array.isArray(data.current.events)&&Array.isArray(data.current.roster)?data.current:(Array.isArray(data.events)&&Array.isArray(data.roster)?data:null);if(!current)throw new Error('Kein gültiger Courtside-Export');if(!confirm('Aktuellen Spielstand und Archiv durch "'+file.name+'" ersetzen?'))return;localStorage.setItem(KEY,JSON.stringify({current,archive:Array.isArray(data.archive)?data.archive:[],undoHistory:[]}));location.reload();}catch(error){toast('Import fehlgeschlagen: '+error.message);}finally{$('import-game-file').value='';}};
setInterval(()=>{renderClock();document.querySelectorAll('[data-minutes-player]').forEach(n=>n.textContent=formatMinutes(playerMinutes(n.dataset.minutesPlayer)));},200);
undoBaseline=structuredClone(state);
state.playingTimeBase??=structuredClone(state.playingTime||{});
initRoster();
initInteraction();
render();
undoBaseline=structuredClone(state);persist();



for(const e of state.events)e.id??=crypto.randomUUID();
state.startingFive??=state.roster.filter(p=>p.onCourt).map(p=>p.id);
function playerName(id){const p=state.roster.find(p=>p.id===id);return p?(p.number?p.number+' ':'')+p.name:'Spieler';}
function reportTime(e){if(e.gameTimeMs==null)return 'Zeit fehlt';const n=Math.ceil(e.gameTimeMs/1000);return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function reportEvents(q){const events=state.events.filter(e=>e.quarter===q);const ordered=[];for(const e of events){if(e.type==='assist'&&e.assistFor&&events.some(s=>s.id===e.assistFor))continue;ordered.push(...events.filter(a=>a.type==='assist'&&a.assistFor===e.id),e);}return ordered;}
function renderReport(){const root=$('game-report');root.replaceChildren();const heading=document.createElement('h2');heading.textContent='Spielbericht';root.append(heading);const summaryLine=document.createElement('p');summaryLine.textContent=(state.finished?'Endstand':'Spielstand')+' · '+state.teams.home.name+' (Heim) '+scoreFor('home')+' : '+scoreFor('away')+' '+state.teams.away.name+' (Gast)';root.append(summaryLine);const five=document.createElement('p');five.textContent='Starting Five: '+(state.startingFive||[]).map(playerName).join(', ');root.append(five);appendTeamAnalysis(root);

const cards=document.createElement('div');cards.className='stats-player-grid';for(const p of state.roster){const events=state.events.filter(e=>e.playerId===p.id),card=document.createElement('article');card.className='stats-player';const header=document.createElement('div');header.className='stats-player-header';const avatar=document.createElement('span');avatar.className='stats-avatar';if(p.photo){const img=document.createElement('img');img.src=p.photo;img.alt=p.name;avatar.append(img);}else avatar.textContent=p.number||p.name.replace('Test · ','').split(/\s+/).map(n=>n[0]).slice(0,2).join('');const name=document.createElement('strong');name.textContent=playerName(p.id);const points=document.createElement('b');points.textContent=summary({events})+' PTS';header.append(avatar,name,points);card.append(header);const minutes=document.createElement('div');minutes.className='player-minutes';minutes.textContent='Spielzeit '+formatMinutes(playerMinutes(p.id));card.append(minutes);card.append(metricStrip(events,hasPlayerCoverage(p.id)?playerPlusMinus(p.id):null));const shots=document.createElement('div');shots.className='stats-shot-grid';for(const [label,types] of [['Trefferquote',['lay','mid','three']],['Dreier',['three']],['Freiwürfe',['ft']]]){const attempts=events.filter(e=>types.includes(e.type)),made=attempts.filter(e=>e.made).length;const item=document.createElement('div');const title=document.createElement('span');title.textContent=label;const ratio=document.createElement('strong');ratio.textContent=made+' / '+attempts.length;const percent=document.createElement('small');percent.textContent=pct({made,attempts:attempts.length});item.append(title,ratio,percent);shots.append(item);}card.append(shots);const extras=document.createElement('div');extras.className='stats-extra-grid';for(const [label,types] of [['Off. Rebounds',['off-rebound']],['Def. Rebounds',['def-rebound']],['Assists',['assist']],['Steals',['steal']],['Ballverluste',['turnover']],['Fouls',['foul']]]){const item=document.createElement('div'),title=document.createElement('span'),value=document.createElement('strong');title.textContent=label;value.textContent=events.filter(e=>types.includes(e.type)).length;item.append(title,value);extras.append(item);}card.append(extras);card.append(makeMiniHeatmap(events));cards.append(card);}root.append(cards);

for(let q=1;q<=5;q++){const rows=reportEvents(q);if(!rows.length&&q!==state.quarter)continue;const h=document.createElement('h3');h.textContent=q===5?'Verlängerung':'Viertel '+q;root.append(h);if(!rows.length){const p=document.createElement('p');p.textContent='Keine Aktionen';root.append(p);}for(const e of rows){const row=document.createElement('div');row.className='report-event';const time=document.createElement('time');const linked=state.events.find(s=>s.id===e.assistFor);time.textContent=reportTime(linked||e);const text=document.createElement('span');text.textContent=(e.type==='substitution'||e.type==='opponent-score'||e.type==='opponent-rebound'||e.type==='score-correction'?'':playerName(e.playerId)+' · ')+description(e).replace(/^.*?Viertel · /,'').replace(/^OT · /,'');row.append(time,text);if(e.type==='assist'){const select=document.createElement('select');select.setAttribute('aria-label','Treffer für Assist von '+playerName(e.playerId));const none=document.createElement('option');none.value='';none.textContent='Ohne Zuordnung';select.append(none);for(const shot of state.events.filter(s=>s.quarter===q&&s.made&&['lay','mid','three'].includes(s.type)&&s.playerId!==e.playerId)){const o=document.createElement('option');o.value=shot.id;o.textContent=reportTime(shot)+' · '+playerName(shot.playerId)+' · Treffer';select.append(o);}select.value=e.assistFor||'';select.onchange=()=>{e.assistFor=select.value||null;persist();renderReport();};row.append(select);}const back=document.createElement('button');back.className='rewind-event';back.textContent='Ab hier zurück';back.onclick=()=>requestRewind(e.id);row.append(back);root.append(row);}}
}
const report=document.createElement('section');report.id='game-report';$('stats-dialog').prepend(report);$('show-stats').onclick=()=>{renderReport();$('stats-dialog').setAttribute('tabindex','-1');$('stats-dialog').showModal();$('stats-dialog').focus({preventScroll:true});$('stats-dialog').scrollTop=0;};

document.addEventListener('pointerdown',e=>{if(!e.target.closest('.center-spot')&&!dragStart)center.classList.add('choice-closed');});

function renderReboundCounts(){const r=reboundMetrics();if($('extra-off-rebound'))$('extra-off-rebound').textContent=r.off;if($('extra-def-rebound'))$('extra-def-rebound').textContent=r.def;if($('opp-count-off'))$('opp-count-off').textContent=r.oppDef;if($('opp-count-def'))$('opp-count-def').textContent=r.oppOff;}
function addOpponentRebound(kind){if(!canRecordAction())return;if(state.finished){toast('Zum Erfassen erst Spiel fortsetzen');return;}state.events.push({type:'opponent-rebound',kind,id:crypto.randomUUID(),quarter:state.quarter,gameTimeMs:clockRemaining(),lineup:currentLineup(),time:new Date().toISOString()});persist();render();toast('Gegner '+(kind==='off'?'Off.':'Def.')+' Rebound');if(navigator.vibrate)navigator.vibrate(15);}
function addOpponentPoint(){if(!canRecordAction())return;if(state.finished){toast('Zum Erfassen erst Spiel fortsetzen');return;}state.events.push({type:'opponent-score',id:crypto.randomUUID(),gameTimeMs:clockRemaining(),points:1,quarter:state.quarter,lineup:currentLineup(),time:new Date().toISOString()});persist();render();toast(opponentTeam().name+' +1');}
$('opponent-points').onclick=null;$('opponent-points').disabled=true;$('opponent-points').setAttribute('aria-label',opponentTeam().name+' Wappen');$('away-score').onclick=addOpponentPoint;

function restoreSnapshot(snapshot){const currentTeams=structuredClone(state.teams),currentSide=state.trackedSide,currentPhotos=Object.fromEntries(state.roster.map(p=>[p.id,p.photo]));state=structuredClone(snapshot);if(!state.teams){state.teams=currentTeams;state.trackedSide=currentSide;}else{for(const side of ['home','away']){const team=state.teams[side];if(team&&team.logo==null&&currentTeams?.[side]?.logo)team.logo=currentTeams[side].logo;}}for(const p of state.roster||[]){if(p.photo==null&&currentPhotos[p.id])p.photo=currentPhotos[p.id];}ensureTeams();state.opponent=opponentTeam().name;lastBoardSide=null;if(state.timeAnchor){const anchor=state.timeAnchor;if(state.clocks?.[anchor.quarter])state.clocks[anchor.quarter].remaining=anchor.remaining;state.timeAnchor=null;}$('opponent-name').textContent=state.opponent||'Gegner';for(const c of Object.values(state.clocks||{})){c.running=false;c.deadline=null;}restoringHistory=true;persist();restoringHistory=false;render();if($('stats-dialog').open)renderReport();}
function rewindTo(id,confirm=true){const index=state.events.findIndex(e=>e.id===id);if(index<0)return;const snapshotIndex=undoHistory.findIndex(s=>s.started===state.started&&s.events.length===index&&!s.events.some(e=>e.id===id));if(snapshotIndex>=0){const snapshot=undoHistory[snapshotIndex];undoHistory=undoHistory.slice(0,snapshotIndex);restoreSnapshot(snapshot);}else{const removed=state.events.slice(index);for(const e of [...removed].reverse())if(e.type==='substitution'){const incoming=state.roster.find(p=>p.id===e.inId),outgoing=state.roster.find(p=>p.id===e.outId);if(incoming&&outgoing){const inIndex=state.roster.indexOf(incoming),outIndex=state.roster.indexOf(outgoing);incoming.onCourt=false;outgoing.onCourt=true;state.roster[inIndex]=outgoing;state.roster[outIndex]=incoming;}}rewindTrackedTime(index,state.events[index]);state.events=state.events.slice(0,index);for(const a of state.events)if(a.assistFor&&!state.events.some(e=>e.id===a.assistFor))delete a.assistFor;undoHistory=[];restoringHistory=true;persist();restoringHistory=false;render();renderReport();}toast('Protokoll ab dieser Aktion zurückgesetzt');}
let rewindId=null;
const rewindDialog=document.createElement('dialog');rewindDialog.id='rewind-dialog';rewindDialog.innerHTML='<h2>Ab dieser Aktion zurückgehen?</h2><p id="rewind-detail"></p><div class="actions"><button id="cancel-rewind">Abbrechen</button><button id="confirm-rewind">Zurückgehen</button></div>';document.body.append(rewindDialog);
function requestRewind(id){rewindId=id;const index=state.events.findIndex(e=>e.id===id);$('rewind-detail').textContent=(state.events.length-index)+' Aktionen werden entfernt, einschließlich dieser Aktion. Punkte, Quoten und Wechsel werden zurückgesetzt.';$('rewind-dialog').showModal();}
$('cancel-rewind').onclick=()=>rewindDialog.close();$('confirm-rewind').onclick=()=>{rewindTo(rewindId);rewindDialog.close();};
let heatmapOpen=false,heatmapPlayer='team';
const heatmapLayer=document.createElement('div');heatmapLayer.id='heatmap-layer';heatmapLayer.hidden=true;$('court').append(heatmapLayer);
const heatmapTools=document.createElement('div');heatmapTools.id='heatmap-tools';heatmapTools.hidden=true;const heatmapTeam=document.createElement('button');heatmapTeam.id='heatmap-team';heatmapTeam.innerHTML='<span aria-hidden="true">●●●</span><span>Team</span>';heatmapTeam.setAttribute('aria-label','Ganzes Team auswählen');heatmapTeam.hidden=true;$('court').append(heatmapTeam);heatmapTeam.onclick=()=>{heatmapPlayer='team';renderHeatmap();};const heatClose=document.createElement('button');heatClose.textContent='×';heatClose.setAttribute('aria-label','Heatmap schließen');heatClose.onclick=()=>{heatmapOpen=false;renderHeatmap();};heatmapTools.append(heatClose);$('court').append(heatmapTools);
const heatButton=document.createElement('button');heatButton.innerHTML='<span class="tool-icon" aria-hidden="true">◉</span><span>Heatmap</span>';heatButton.onclick=()=>{heatmapOpen=!heatmapOpen;if(heatmapOpen)heatmapPlayer='team';renderHeatmap();};$('court').querySelector('.actions').prepend(heatButton);
function heatValues(events,p){const shots=events.filter(e=>e.spot===p[0]&&e.type===p[2]);return {attempts:shots.length,made:shots.filter(e=>e.made).length};}
function heatColor(c,p){if(!c.attempts)return '#697267';const expected=heatExpected(p);if(expected==null)return '#697267';const ratio=(c.made/c.attempts*100)/expected;return ratio<.5?'#a62d32':ratio<.8?'#e38332':ratio<1.2?'#e0c34a':ratio<1.6?'#91be51':'#277747';}
function statViewEvents(){return $('court').classList.contains('heatmap-visible')?(heatmapPlayer==='team'?state.events:state.events.filter(e=>e.playerId===heatmapPlayer)):playerEvents();}
function renderHeatmap(){if(typeof heatmapOpen==='undefined')return;heatmapLayer.hidden=!heatmapOpen;heatmapTools.hidden=!heatmapOpen;heatmapTeam.hidden=!heatmapOpen;$('court').classList.toggle('heatmap-visible',heatmapOpen);renderRoster();for(const [type,label] of EXTRAS){const wrap=document.querySelector('[data-action="'+type+'"]'),b=wrap?.querySelector('.rebound-main')||wrap,sub=wrap?.querySelector('.opponent-rebound');if(b){b.disabled=heatmapOpen;b.setAttribute('aria-label',heatmapOpen?label+' Statistik':label+' hinzufügen');}if(sub)sub.disabled=heatmapOpen;$('extra-'+type).textContent=statViewEvents().filter(e=>e.type===type).length;}renderReboundCounts();if(!heatmapOpen)return;if(heatmapPlayer!=='team'&&!state.roster.some(p=>p.id===heatmapPlayer))heatmapPlayer='team';heatmapTeam.classList.toggle('active',heatmapPlayer==='team');heatmapTeam.setAttribute('aria-pressed',heatmapPlayer==='team');const events=heatmapPlayer==='team'?state.events:state.events.filter(e=>e.playerId===heatmapPlayer);heatmapLayer.replaceChildren();heatmapLayer.append(makeHeatZones(events,(state.handedness||'right')==='right'));for(const p of POSITIONS){const c=heatValues(events,p),marker=document.createElement('div');marker.className='heat-marker';marker.style.left=((state.handedness||'right')==='right'?100-p[4]*650/1100:p[4]*650/1100)+'%';marker.style.top=(100-p[3])+'%';marker.style.background='transparent';marker.title=p[1];const ratio=document.createElement('strong');ratio.textContent=c.made+'/'+c.attempts;const rate=document.createElement('span');rate.textContent=pct(c);marker.append(ratio,rate);heatmapLayer.append(marker);}const ft=events.filter(e=>e.type==='ft');const field=events.filter(e=>['lay','mid','three'].includes(e.type)),three=events.filter(e=>e.type==='three');heatmapTools.dataset.ft=summary({events})+' Punkte · Trefferquote '+pct({made:field.filter(e=>e.made).length,attempts:field.length})+' · 3er '+three.filter(e=>e.made).length+'/'+three.length+' ('+pct({made:three.filter(e=>e.made).length,attempts:three.length})+') · FW '+ft.filter(e=>e.made).length+'/'+ft.length+' ('+pct({made:ft.filter(e=>e.made).length,attempts:ft.length})+')';}
function makeMiniHeatmap(events){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.classList.add('mini-heatmap');const right=(state.handedness||'right')==='right';svg.setAttribute('viewBox',right?'550 0 550 700':'0 0 550 700');svg.setAttribute('role','img');svg.setAttribute('aria-label','Wurfheatmap im Spielfeldraster');const base=$('court').querySelector('svg');const field=base.querySelector('g').cloneNode(true);field.querySelector('rect').setAttribute('fill','#314536');if(right){const mirror=document.createElementNS(ns,'g');mirror.setAttribute('transform','translate(1100 0) scale(-1 1)');mirror.append(field);svg.append(mirror);}else svg.append(field);const zones=makeHeatZones(events,right);for(const polygon of [...zones.children])svg.append(polygon);for(const p of POSITIONS){const c=heatValues(events,p),g=document.createElementNS(ns,'g');g.setAttribute('transform','translate('+(right?1100-p[4]*6.5:p[4]*6.5)+','+(100-p[3])*7+')');const circle=document.createElementNS(ns,'circle');circle.setAttribute('r','39');circle.setAttribute('fill','#18261b55');const text=document.createElementNS(ns,'text');text.setAttribute('text-anchor','middle');text.setAttribute('fill','#fff');text.setAttribute('font-size','19');text.setAttribute('y','-3');text.textContent=c.made+'/'+c.attempts;const rate=text.cloneNode();rate.setAttribute('y','19');rate.setAttribute('font-size','15');rate.textContent=pct(c);const title=document.createElementNS(ns,'title');title.textContent=p[1]+' '+c.made+'/'+c.attempts+' '+pct(c);g.append(title,circle,text,rate);svg.append(g);}return svg;}

undoBaseline=structuredClone(state);restoringHistory=true;persist();restoringHistory=false;


var heatClipSerial=0;
function makeHeatZones(events,right){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.classList.add('heat-zones');svg.setAttribute('viewBox','0 0 1100 700');svg.setAttribute('preserveAspectRatio','xMidYMid meet');
 const joinX=heatArcX(244);
 const prefix='heat-clip-'+(++heatClipSerial)+'-',defs=document.createElementNS(ns,'defs');
 // Identische Pfade wie das Spielfeld: Grundlinie, Freiwurfzone und kubischer Dreierbogen.
 const outer='M24 24H676V550H24Z',arc='M65 24V144C65 490 635 490 635 144V24Z',lane='M244 24H456V165H244Z';
 for(const [type,d] of [['lay',lane],['mid',arc+' '+lane],['three',outer+' '+arc]]){const clip=document.createElementNS(ns,'clipPath');clip.id=prefix+type;clip.setAttribute('clipPathUnits','userSpaceOnUse');const path=document.createElementNS(ns,'path');path.setAttribute('d',d);path.setAttribute('transform','translate(0 700) rotate(-90)');path.setAttribute('clip-rule','evenodd');path.setAttribute('fill-rule','evenodd');clip.append(path);defs.append(clip);}svg.append(defs);
 const group=document.createElementNS(ns,'g');if(right)group.setAttribute('transform','translate(1100 0) scale(-1 1)');svg.append(group);
 const sites=POSITIONS.map(p=>[p[4]*6.5,(100-p[3])*7]);
 for(let i=0;i<sites.length;i++){let polygon=[[24,24],[550,24],[550,676],[24,676]];const [sx,sy]=sites[i];
  // Teilung nur innerhalb derselben Wurfart; Feldlinien begrenzen die Wurfarten exakt.
  for(let j=0;j<sites.length;j++){if(i===j||POSITIONS[i][2]!==POSITIONS[j][2])continue;const [tx,ty]=sites[j],a=tx-sx,b=ty-sy,c=(tx*tx+ty*ty-sx*sx-sy*sy)/2;const next=[];for(let k=0;k<polygon.length;k++){const start=polygon[k],end=polygon[(k+1)%polygon.length],ds=a*start[0]+b*start[1]-c,de=a*end[0]+b*end[1]-c;if(ds<=0)next.push(start);if((ds<=0)!==(de<=0)){const t=ds/(ds-de);next.push([start[0]+t*(end[0]-start[0]),start[1]+t*(end[1]-start[1])]);}}polygon=next;}
  // Explizite Zonen nach der Nutzerskizze, in gedrehten Spielfeldkoordinaten.
  const zoneId=POSITIONS[i][0];
  const sketchZones={
   'lay-r':[[24,244],[165,244],[165,350],[24,350]],
   'lay-l':[[24,350],[165,350],[165,456],[24,456]],
   'mid-top':[[165,244],[550,244],[550,456],[165,456]],
   'mid-r':[[24,24],[248,24],[165,244],[24,244]],
   'mid-l':[[24,456],[165,456],[248,676],[24,676]],
   'mid-wing-r':[[248,24],[550,24],[550,244],[165,244]],
   'mid-wing-l':[[165,456],[550,456],[550,676],[248,676]]
  };
  if(sketchZones[zoneId])polygon=sketchZones[zoneId];
  // Die Eckdreier folgen denselben schrägen Grenzen wie die Baseline-Zonen.
  if(zoneId==='three-r')polygon=[[24,24],[248,24],[165,244],[24,244]];
  if(zoneId==='three-l')polygon=[[24,456],[165,456],[248,676],[24,676]];
  if(zoneId==='three-wing-r')polygon=[[248,24],[550,24],[550,206],[joinX,244],[165,244]];
  if(zoneId==='three-wing-l')polygon=[[165,456],[joinX,456],[550,494],[550,676],[248,676]];
  if(zoneId==='three-top')polygon=[[joinX,244],[550,206],[550,494],[joinX,456]];
  const value=heatValues(events,POSITIONS[i]),zone=document.createElementNS(ns,'polygon');zone.setAttribute('points',polygon.map(([x,y])=>x+','+y).join(' '));zone.setAttribute('clip-path','url(#'+prefix+POSITIONS[i][2]+')');zone.setAttribute('fill',heatColor(value,POSITIONS[i]));zone.setAttribute('fill-opacity',value.attempts&&heatExpected(POSITIONS[i])!=null?'.72':'.08');zone.setAttribute('stroke','none');group.append(zone);
 }
 // Jede Trennkante wird einmal gezeichnet; gemeinsame Eckpunkte liegen exakt auf dem Bogen.
 const boundaries=document.createElementNS(ns,'g');boundaries.setAttribute('fill','none');boundaries.setAttribute('stroke','#fff7e5');boundaries.setAttribute('stroke-width','3');boundaries.setAttribute('stroke-linejoin','round');boundaries.setAttribute('stroke-linecap','butt');
 const inner=document.createElementNS(ns,'path');inner.setAttribute('d','M24 244H'+joinX+'M24 456H'+joinX);boundaries.append(inner);
 const layDivider=document.createElementNS(ns,'path');layDivider.setAttribute('d','M24 350H165M165 244V456');boundaries.append(layDivider);
 const sides=document.createElementNS(ns,'path');sides.setAttribute('d','M248 24L165 244M165 456L248 676');boundaries.append(sides);
 const rays=document.createElementNS(ns,'path');rays.setAttribute('d','M'+joinX+' 244L550 206M'+joinX+' 456L550 494');boundaries.append(rays);group.append(boundaries);
 const courtLines=$('court').querySelector('svg>g').cloneNode(true);courtLines.querySelectorAll('rect').forEach(r=>r.remove());courtLines.querySelectorAll('[opacity]').forEach(e=>e.removeAttribute('opacity'));group.append(courtLines);
 return svg;
}
function heatArcX(y){const target=700-y;let lo=0,hi=1;for(let n=0;n<50;n++){const t=(lo+hi)/2,x=65+570*(3*t*t-2*t*t*t);if(x<target)lo=t;else hi=t;}const t=(lo+hi)/2;return 144+1038*t*(1-t);}



const HEAT_MODELS={
 U8:[[30,18,10,null],[35,22,12,null],[40,25,15,null],[45,28,17,null],[50,30,20,null]],
 U10:[[35,20,12,5],[40,24,15,7],[45,27,17,9],[50,30,20,11],[55,33,22,13]],
 U12:[[40,23,15,7],[45,27,18,10],[50,30,21,13],[55,34,24,16],[60,37,27,19]],
 U14:[[43,25,17,10],[48,29,21,13],[53,33,24,16],[57,36,27,19],[61,39,30,22]],
 U16:[[46,27,19,13],[51,31,23,16],[56,35,27,20],[60,38,30,23],[64,42,33,27],[68,45,36,30]],
 U18:[[48,29,21,15],[53,33,25,18],[57,36,28,22],[61,40,31,25],[65,43,34,29],[69,46,37,32]],
 U20:[[50,30,22,16],[54,34,26,20],[58,37,29,23],[62,40,32,26],[66,44,35,30],[70,47,38,33]],
 Erwachsene:[[48,28,21,15],[54,33,25,20],[58,36,28,23],[61,39,31,26],[64,42,34,29],[67,45,36,32],[70,47,38,34],[72,49,40,35],[74,51,42,36]]
};
let heatCalibration={age:'U14',level:4};try{heatCalibration={...heatCalibration,...JSON.parse(localStorage.getItem('courtside-heat-calibration')||'{}')};}catch{}
function heatExpected(p){const rows=HEAT_MODELS[heatCalibration.age]||HEAT_MODELS.U14,row=rows[Math.min(heatCalibration.level,rows.length-1)];const type=p?.[2]==='lay'?0:p?.[2]==='three'?3:p?.[0]==='mid-l'||p?.[0]==='mid-r'?1:2;return row[type];}
const calibrationForm=document.createElement('form');calibrationForm.id='heat-calibration-form';calibrationForm.innerHTML='<h3>Heatmap-Bewertung</h3><label>Altersklasse<select id="heat-age"></select></label><label>Leistungsstufe<select id="heat-level"></select></label><p class="calibration-note">Modellwerte, keine offiziellen Ligadurchschnitte. Korbleger: Ring; Baseline-Zweier: kurze Zweier; übrige Zweier: lange Zweier.</p><button type="submit">Bewertung übernehmen</button>';$('settings-dialog').append(calibrationForm);
for(const age of Object.keys(HEAT_MODELS)){const o=document.createElement('option');o.value=age;o.textContent=age==='U20'?'U19 / U20':age;$('heat-age').append(o);}$('heat-age').value=heatCalibration.age;
function heatLevels(){const age=$('heat-age').value,labels=age==='Erwachsene'?['Freizeit','Kreis','Bezirk','Land','Oberliga','Regionalliga','ProB / 2. DBBL','ProA / 1. DBBL','BBL']:['Einstieg','Kreis','Bezirk','Land','Oberste Landes-/Regionsebene','Nachwuchs-Bundesliga'];$('heat-level').replaceChildren();labels.slice(0,HEAT_MODELS[age].length).forEach((label,i)=>{const o=document.createElement('option');o.value=i;o.textContent=label;$('heat-level').append(o);});$('heat-level').value=Math.min(heatCalibration.level,HEAT_MODELS[age].length-1);}
$('heat-age').onchange=heatLevels;heatLevels();calibrationForm.onsubmit=e=>{e.preventDefault();heatCalibration={age:$('heat-age').value,level:Number($('heat-level').value)};localStorage.setItem('courtside-heat-calibration',JSON.stringify(heatCalibration));renderHeatmap();if($('stats-dialog').open)renderReport();$('settings-dialog').close();};

center.onpointerleave=()=>{center.classList.add('choice-closed');};
