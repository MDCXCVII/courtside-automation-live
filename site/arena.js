// Reuse the existing controls and storage in a single arena surface.
const arena=document.getElementById('court');
for(const selector of ['.game-score','.roster','.score','#extras','.actions','#save-note','#legacy-rebounds'])arena.append(document.querySelector(selector));
const detail=document.createElement('dialog');detail.id='stats-dialog';
const close=document.createElement('button');close.textContent='Schließen';close.onclick=()=>detail.close();
for(const selector of ['.shooting','.free','.recent']){const element=document.querySelector(selector);if(element)detail.append(element);}
detail.append(close);document.body.append(detail);
document.querySelector('aside').remove();
const stats=document.createElement('button');stats.id='show-stats';stats.textContent='Statistik';stats.onclick=()=>detail.showModal();arena.querySelector('.actions').append(stats);

const rosterOptions=document.createElement('div');rosterOptions.className='roster-options';for(const id of ['swap-mode','handedness','fullscreen'])rosterOptions.append(document.getElementById(id));document.getElementById('roster-dialog').append(rosterOptions);

const clockButton=document.createElement('button');clockButton.id='game-clock';clockButton.innerHTML='<strong id="clock-time">10:00</strong><span id="clock-state">▶</span>';document.querySelector('.score-separator').replaceWith(clockButton);
const settings=document.createElement('dialog');settings.id='settings-dialog';settings.innerHTML='<h2>Einstellungen</h2><form id="clock-settings"><label>Viertellänge (Minuten)<input id="period-minutes" type="number" min="1" max="60" value="10" required></label><label>Verlängerung (Minuten)<input id="ot-minutes" type="number" min="1" max="30" value="5" required></label><button type="submit">Übernehmen</button></form><button id="reset-clock">Aktuelles Viertel zurücksetzen</button><button id="close-settings">Schließen</button>';document.body.append(settings);settings.append(rosterOptions);
const settingsButton=document.createElement('button');settingsButton.id='settings-button';settingsButton.textContent='Einstellungen';arena.querySelector('.actions').append(settingsButton);
const rosterButton=document.createElement('button');rosterButton.id='main-roster';rosterButton.innerHTML='<span class=\"tool-icon\" aria-hidden=\"true\">👥</span><span>Kader</span>';rosterButton.setAttribute('aria-label','Kader bearbeiten');rosterButton.onclick=()=>openRoster();arena.querySelector('.actions').insertBefore(rosterButton,document.getElementById('show-stats'));
const directionButton=document.createElement('button');directionButton.id='main-direction';directionButton.innerHTML='<span class="tool-icon" aria-hidden="true">↔</span><span>Angriff →</span>';directionButton.setAttribute('aria-label','Spielrichtung wechseln');directionButton.onclick=()=>{state.handedness=(state.handedness||'right')==='right'?'left':'right';persist();render();};arena.querySelector('.actions').insertBefore(directionButton,document.getElementById('show-stats'));
const toolIcons={undo:'↶',export:'↗',new:'＋','show-stats':'▥','settings-button':'⚙'};for(const [id,icon] of Object.entries(toolIcons)){const b=document.getElementById(id);const label={undo:'Rückgängig',export:'Export',new:'Neues Spiel','show-stats':'Statistik','settings-button':'Einstellungen'}[id];b.innerHTML='<span class="tool-icon" aria-hidden="true">'+icon+'</span><span>'+label+'</span>';b.setAttribute('aria-label',label);}

const opponentCrest=document.querySelector('.board-team:last-child .crest');const opponentButton=document.createElement('button');opponentButton.id='opponent-points';opponentButton.className='crest';opponentButton.setAttribute('aria-label','Gegnerpunkte erfassen');opponentButton.innerHTML=opponentCrest.innerHTML;opponentCrest.replaceWith(opponentButton);
const boardUndo=document.getElementById('undo');boardUndo.innerHTML='↶';boardUndo.title='Letzte Aktion zurücknehmen';document.querySelector('.result-heading').prepend(boardUndo);

const opponentScoreButton=document.createElement('button');opponentScoreButton.id='away-score';opponentScoreButton.className='opponent-score-tap';opponentScoreButton.setAttribute('aria-label','Gegnerpunkte plus eins');document.getElementById('away-score').replaceWith(opponentScoreButton);opponentButton.setAttribute('aria-label','Gegnerpunkte plus eins');
