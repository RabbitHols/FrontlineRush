import {AMMO_CAPACITY,AMMO_LOW} from './ammo';
import {UNLOCK_ORDER,weaponUnlocked,trialAvailable,nextWeapon,nextPurchase,TRIAL_SECONDS} from './career';
import {languageMenu} from './language-menu';
import {WEAPONS,RUN_WEAPON_COST,WEAPON_MODES,type WeaponMode} from './weapons';
import {t,setLocale,getLocale,resolveLocale,bindStaticText} from './i18n';
import './style.css';
import { Game, freshSave, upgradeCost } from './game';
import { World } from './world';
import { platform } from './platform';
import { START_CAP, MANEUVER_BACK, MANEUVER_FORWARD, MANEUVER_SPEED, startingArmy } from './progression';
import { CombatAudio } from './combat-audio';
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
setLocale(resolveLocale(navigator.languages?.length?navigator.languages:[navigator.language]));
const translateStatic=bindStaticText(document.body);translateStatic();
const canvas = el<HTMLCanvasElement>('game');
const game = new Game(freshSave());
const combatAudio = new CombatAudio();
let world: World;
let selectedWeapon:WeaponMode|undefined;let selectedTrial=false;
let loading = true, failedLoad = false, platformAudio = platform.audioEnabled(), toastTimer = 0;
let audio: AudioContext | undefined;
let systemPaused = false;
let resultsPending=false;
let renderFrame: () => void;
let resetDelta = false;
let focusBeforeSystemPause: HTMLElement | null = null;
function audioAllowed() {
  return !systemPaused && game.phase !== 'paused' && platformAudio && (platform.cloud || game.save.sound);
}
function syncAudio() {
  if (!audio) return Promise.resolve();
  if (audioAllowed()) return audio.resume().catch(() => {});
  combatAudio.stop(); return audio.suspend().catch(() => {});
}
let pointer: number | null = null, lastPointerX = 0, lastPointerY = 0;
const keys = new Set<string>();
function unlockAudio() {
  audio ??= new AudioContext();
  return Promise.all([syncAudio(),combatAudio.attach(audio)]).then(()=>{}).catch(()=>toast(t('Audio non disponibile'),true));
}
function playCasino(kind:'bonus'|'multiplier'|'victory'|'click') {
  if(!audioAllowed()||(!platform.cloud&&document.hidden))return;
  if(kind==='victory')combatAudio.victory();
  else if(kind==='click')combatAudio.click();
  else combatAudio.reward(kind==='multiplier');
}
function toast(text: string, hurt = false, reward = false, duration = 950) { el('toast').textContent = text; el('toast').style.color = hurt ? '#ff967b' : reward ? '#ffdc7f' : '#9aefbd'; el('toast').classList.toggle('casino-reward',reward); el('toast').classList.add('visible'); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => el('toast').classList.remove('visible'), duration); }
function restartAnimation(node:HTMLElement,name:string){node.classList.remove(name);void node.offsetWidth;node.classList.add(name);}
function flash(kind:'heart-hit'|'rescue'){const node=el('hit-flash');node.classList.remove('heart-hit','rescue');void node.offsetWidth;node.classList.add(kind);}
function careerGoal(){
  const free=UNLOCK_ORDER.find(mode=>trialAvailable(game.save,mode));
  if(free)return t('Prova {weapon} gratis per {n} s',{weapon:t(WEAPONS[free].label),n:TRIAL_SECONDS});
  const purchase=nextPurchase(game.save);
  if(purchase)return t('Mancano {n} monete per {weapon}',{n:purchase.missing,weapon:t(WEAPONS[purchase.mode].label)});
  const next=nextWeapon(game.save);
  return next?t('Prossimo sblocco: {weapon} · {n} corse da 30 s',{weapon:t(WEAPONS[next].label),n:UNLOCK_ORDER.indexOf(next)+1-game.save.completedRuns}):t('Tutte le armi sbloccate. Prova una nuova strategia!');
}
function updateMenu() {
  const s = game.save,first=!s.tutorialComplete&&s.completedRuns===0;
  el('home').classList.toggle('first-run',first);document.body.classList.toggle('first-run-home',first&&game.phase==='ready');
  el('career-goal').textContent=first?t('Muovi la squadra. Lo sparo è automatico.'):careerGoal();
  for(const mode of ['base',...WEAPON_MODES] as const){
    const button=el<HTMLButtonElement>('weapon-'+mode),selected=(selectedWeapon??'base')===mode;
    const unlocked=mode==='base'||weaponUnlocked(s,mode),free=mode!=='base'&&trialAvailable(s,mode);
    button.hidden=mode!=='base'&&!unlocked&&mode!==nextWeapon(s);
    button.disabled=loading||!unlocked||(mode!=='base'&&!free&&s.coins<RUN_WEAPON_COST[mode]);
    button.classList.toggle('locked',!unlocked);button.classList.toggle('trial',free);
    button.setAttribute('aria-pressed',String(selected));
    button.querySelector('b')!.textContent=mode==='base'?t('Blaster base'):t(WEAPONS[mode].label);
    button.querySelector('small')!.textContent=mode==='base'?t('Gratis'):t(WEAPONS[mode].detail);
    button.querySelector('strong')!.textContent=mode==='base'?'✦ 0':!unlocked?t('SBLOCCO · {n} CORSE',{n:UNLOCK_ORDER.indexOf(mode)+1}):free?t('PROVA GRATIS · {n} s',{n:TRIAL_SECONDS}):`✦ ${RUN_WEAPON_COST[mode]}`;
  }
  const chosen=selectedWeapon,canUpgrade=(['army','power'] as const).some(kind=>!(kind==='army'&&startingArmy(s.army)>=START_CAP)&&s.coins>=upgradeCost(s[kind]));
  el('armory-summary').textContent=`${chosen?t(WEAPONS[chosen].label):t('Blaster base')} · ${t('Danno livello {n}',{n:s.power+1})}`;
  el<HTMLImageElement>('armory-weapon-art').src=`${import.meta.env.BASE_URL}assets/weapons/blaster-${chosen?WEAPONS[chosen].model:'a'}.png`;
  el('armory-badge').hidden=loading||!(canUpgrade||WEAPON_MODES.some(mode=>trialAvailable(s,mode)));
  el('armory-coins').textContent=String(s.coins);el<HTMLButtonElement>('open-armory').disabled=loading;
  el('armory-note').textContent=t('Vale per una corsa. Paghi quando inizi.')+' '+t('Sblocchi: {n}/6 · corse ≥30 s',{n:Math.min(6,s.completedRuns)});
  if(!loading)el('play-label').textContent=selectedWeapon?(selectedTrial?t('PROVA GRATIS · {n} s',{n:TRIAL_SECONDS}):t('ACQUISTA E INIZIA · {n}',{n:RUN_WEAPON_COST[selectedWeapon]})):t(first?'GIOCA':'INIZIA LA CORSA');
  el('armory-play-label').textContent=el('play-label').textContent??'';el<HTMLButtonElement>('armory-play').disabled=el<HTMLButtonElement>('play').disabled;
  el('coins').textContent = String(s.coins); el('level-label').textContent = t('ONDATE');
  el('army-tier').textContent = t('{n} truppe iniziali',{n:startingArmy(s.army)}); el('power-tier').textContent = t('Danno livello {n}',{n:s.power+1});
  for (const kind of ['army', 'power'] as const) {const capped=kind==='army'&&startingArmy(s.army)>=START_CAP;el(kind + '-cost').textContent=capped?t('MAX'):String(upgradeCost(s[kind]));el<HTMLButtonElement>('upgrade-' + kind).disabled=loading||capped||s.coins<upgradeCost(s[kind]);}
  el('best-time').textContent=clockTime(s.bestTime);el('best-wave').textContent=String(s.bestWave);el('best-kills').textContent=String(s.best);
  el('stage-detail').textContent=t('Combatti. Potenzia. Riparti.');
  el('sound-icon').textContent = s.sound ? '♪' : '♫̸'; el('sound-label').textContent=t(s.sound?'Disattiva audio':'Attiva audio'); el('sound').setAttribute('aria-label', s.sound ? t('Disattiva audio') : t('Attiva audio')); el('sound').setAttribute('aria-pressed', String(s.sound));
}
function clockTime(seconds:number){return `${Math.floor(seconds/60).toString().padStart(2,'0')}:${Math.floor(seconds%60).toString().padStart(2,'0')}`;}
async function save() {
  try { await platform.save(game.save); el('save-status').textContent = platform.cloud ? t('Progressi salvati sul tuo account YouTube') : t('Progressi salvati su questo dispositivo'); }
  catch { el('save-status').textContent = t('Salvataggio non riuscito. Riprova con il prossimo acquisto o partita.'); toast(t('Salvataggio non riuscito'), true); }
}
async function load() {
  try { const [loadedSave] = await Promise.all([platform.load(), world.ready, combatAudio.ready]); game.save = loadedSave; if(loadedSave.locale)setLocale(loadedSave.locale);translateStatic();languagePicker.sync();game.reset(); world.rebuild(); loading = false; failedLoad = false; el<HTMLButtonElement>('play').disabled = false; el('play-label').textContent = t('INIZIA LA CORSA'); updateMenu(); el('save-status').textContent = platform.cloud ? t('Progressi collegati al tuo account YouTube') : t('Progressi salvati su questo dispositivo'); platform.ready(); }
  catch { failedLoad = true; el<HTMLButtonElement>('play').disabled = false; el('play-label').textContent = t('RIPROVA CARICAMENTO'); el('save-status').textContent = t('Impossibile caricare il gioco o i progressi. Riprova.'); }
}
let armoryFocus:HTMLElement|null=null;
function armoryOpen(){return !el('armory-sheet').hidden;}
function openArmory(){
  if(loading||systemPaused||game.phase!=='ready')return;
  armoryFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
  updateMenu();el('armory-sheet').hidden=false;el('home').inert=true;document.querySelector<HTMLElement>('.topbar')!.inert=true;
  el('armory-close').focus({preventScroll:true});
}
function closeArmory(restoreFocus=true){
  if(!armoryOpen())return;
  el('armory-sheet').hidden=true;el('home').inert=false;document.querySelector<HTMLElement>('.topbar')!.inert=false;
  if(restoreFocus)armoryFocus?.focus({preventScroll:true});
}
function start() {
  if (failedLoad) { void load(); return; }
  if (loading || systemPaused) return;
  languagePicker.close(false);closeArmory(false);
  if(!game.start(selectedWeapon,{guided:!game.save.tutorialComplete,trial:selectedTrial,rounds:true})){toast(t('Monete insufficienti'),true);return;}
  selectedWeapon=undefined;selectedTrial=false;updateMenu();void save();
  void unlockAudio().then(()=>{if(game.phase==='playing')playCasino('click');}); el('home').hidden = true; el('footer').hidden = true; el('hud').hidden = false;el('pause').hidden = false; el('lane-controls').hidden=false; document.body.classList.add('playing'); canvas.focus();
}
function renderRoundShop(){
  el('round-shop-title').textContent=t('ONDATA {n}',{n:game.round})+' ✓';
  el('round-earned').textContent=`+${game.roundLastReward} ✦`;
  el('round-wallet').textContent=`✦ ${game.roundCoins}`;
  el('round-wallet').setAttribute('aria-label',t('Monete della corsa: {n}',{n:game.roundCoins}));
  el('round-offers').replaceChildren();
  for(const offer of game.shopOffers){
    const button=document.createElement('button');button.className='round-offer';button.dataset.offer=offer.id;
    button.disabled=game.roundCoins<offer.price;
    const art=document.createElement(offer.weapon?'img':'span');art.className='round-offer-art';
    if(art instanceof HTMLImageElement){art.src=`${import.meta.env.BASE_URL}assets/weapons/blaster-${WEAPONS[offer.weapon!].model}.png`;art.alt='';}
    else{art.textContent=offer.id==='recruits'?'♟':offer.id==='guard'?'⬡':'⌖';art.setAttribute('aria-hidden','true');}
    const copy=document.createElement('span'),title=document.createElement('b'),detail=document.createElement('small');
    title.textContent=offer.weapon?t(WEAPONS[offer.weapon].label):t(offer.id==='recruits'?'Rinforzi':offer.id==='guard'?'Protezione':'Potenza');
    detail.textContent=offer.weapon?t(WEAPONS[offer.weapon].detail):offer.id==='recruits'?t('+{n} soldati',{n:offer.amount}):offer.id==='guard'?t('Blocca {n} proiettili',{n:offer.amount}):t('+{n}% danno base',{n:offer.amount});
    copy.append(title,detail);const price=document.createElement('strong');price.textContent=`✦ ${offer.price}`;button.append(art,copy,price);
    button.addEventListener('click',()=>{if(!systemPaused&&game.buyRoundOffer(offer.id))closeRoundShop();});
    el('round-offers').append(button);
  }
}
function openRoundShop(){
  keys.clear();pointer=null;combatAudio.stop();renderRoundShop();el('round-shop').hidden=false;
  el('pause').hidden=true;el('lane-controls').hidden=true;canvas.inert=true;
  document.querySelector<HTMLElement>('.topbar')!.inert=true;
  el('round-offers').querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({preventScroll:true});
  playCasino('bonus');
}
function closeRoundShop(){
  el('round-shop').hidden=true;canvas.inert=false;document.querySelector<HTMLElement>('.topbar')!.inert=false;
  el('pause').hidden=false;el('lane-controls').hidden=false;resetDelta=true;keys.clear();pointer=null;canvas.focus();void unlockAudio().then(()=>playCasino('click'));
}
el('round-skip').addEventListener('click',()=>{if(!systemPaused&&game.skipRoundShop())closeRoundShop();});
el('round-shop').addEventListener('keydown',event=>{
  if(event.key!=='Tab')return;
  const buttons=Array.from(el('round-shop').querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));const first=buttons[0],last=buttons.at(-1);
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
});
let settingsFocus:HTMLElement|null=null;let pausedPhase:'playing'|'overrun'='playing';
function openSettings(){
  if(systemPaused||loading||!['ready','playing','paused','shopping','overrun'].includes(game.phase))return;
  settingsFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
  if(game.phase==='playing'||game.phase==='overrun'){pausedPhase=game.phase;game.phase='paused';keys.clear();pointer=null;syncAudio();}
  el('pause-screen').hidden=false;el('quit').hidden=game.phase==='ready';
  el('resume').textContent=t(game.phase==='ready'?'Chiudi':'RIPRENDI');
  el('round-shop').inert=true;el('home').inert=true;document.querySelector<HTMLElement>('.topbar')!.inert=true;
  el('settings-close').focus({preventScroll:true});
}
function pause(){if(game.phase==='playing'||game.phase==='overrun')openSettings();}
function resume(){
  if(systemPaused)return;
  languagePicker.close(false);el('pause-screen').hidden=true;
  el('round-shop').inert=false;el('home').inert=false;document.querySelector<HTMLElement>('.topbar')!.inert=false;
  if(game.phase==='paused'){game.phase=pausedPhase;resetDelta=true;syncAudio();canvas.focus();}
  else settingsFocus?.focus({preventScroll:true});
}
function home() {
  if(systemPaused)return;
  if(game.phase==='playing'||game.phase==='paused'||game.phase==='shopping'||game.phase==='overrun'){game.finish();void save();}
  el('round-shop').inert=false;el('home').inert=false;document.querySelector<HTMLElement>('.topbar')!.inert=false;languagePicker.close(false);
  canvas.inert=false;resultsPending=false;combatAudio.stop();keys.clear();pointer=null;game.reset();world.rebuild();
  closeArmory(false);el('home').hidden=false;el('footer').hidden=false;el('hud').hidden=true;el('pause').hidden=true;el('lane-controls').hidden=true;el('pause-screen').hidden=true;el('result').hidden=true;el('round-shop').hidden=true;
  document.body.classList.remove('playing');updateMenu();
}
function results() {
  el('result-eyebrow').textContent=game.newRecord?t('NUOVO RECORD'):t('CORSA TERMINATA');
  el('result-title').innerHTML=clockTime(game.elapsed)+'<span>!</span>';
  el('reward').textContent='+'+game.earned;el('result-kills').textContent=String(game.kills);el('result-medal').textContent=game.newRecord?'✦':'⌖';

  el('result-best').textContent=t('RECORD: {time}',{time:clockTime(game.save.bestTime)});
  el('result-goal').textContent=careerGoal();
  el('hud').hidden=true;el('result').hidden=false;el('pause').hidden=true;el('lane-controls').hidden=true;updateMenu();void save();combatAudio.stop();if(game.newRecord&&game.elapsed>=20)playCasino('victory');
}

let languagePaused=false;
const languagePicker=languageMenu(code=>{
  if(loading||systemPaused)return;
  setLocale(code);game.save.locale=getLocale();translateStatic();updateMenu();el('resume').textContent=t(game.phase==='ready'?'Chiudi':'RIPRENDI');if(game.phase==='shopping')renderRoundShop();world.refreshLanguage();void save();
},open=>{
  if(open&&game.phase==='playing'){languagePaused=true;game.phase='paused';keys.clear();pointer=null;syncAudio();}
  else if(!open&&languagePaused){languagePaused=false;if(game.phase==='paused'&&!systemPaused){game.phase='playing';resetDelta=true;syncAudio();}}
});
el('settings').addEventListener('click',openSettings);el('round-settings').addEventListener('click',openSettings);
el('settings-close').addEventListener('click',resume);
el('pause-screen').addEventListener('click',event=>{if(event.target===el('pause-screen'))resume();});
el('pause-screen').addEventListener('keydown',event=>{
  if(event.key!=='Tab')return;
  const buttons=Array.from(el('pause-screen').querySelectorAll<HTMLButtonElement>('button:not(:disabled)')).filter(b=>b.getClientRects().length>0);
  const first=buttons[0],last=buttons.at(-1);
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
});
el('retry').addEventListener('click',()=>{home();start();});
el('open-armory').addEventListener('click',openArmory);el('armory-close').addEventListener('click',()=>closeArmory());
el('armory-play').addEventListener('click',start);
el('armory-sheet').addEventListener('click',event=>{if(event.target===el('armory-sheet'))closeArmory();});
el('armory-sheet').addEventListener('keydown',event=>{
  if(event.key!=='Tab')return;
  const buttons=Array.from(el('armory-sheet').querySelectorAll<HTMLButtonElement>('button:not(:disabled)')).filter(b=>b.getClientRects().length>0);
  const first=buttons[0],last=buttons.at(-1);
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
});
el('play').addEventListener('click', start); el('pause').addEventListener('click', pause); el('resume').addEventListener('click', resume); el('quit').addEventListener('click', home); el('continue').addEventListener('click', home);
document.querySelector('.brand')?.addEventListener('click', event => { event.preventDefault(); if(game.phase==='playing')pause(); else if(!loading)home(); });
el('sound').addEventListener('click', () => { if(loading || systemPaused)return; game.save.sound = !game.save.sound; void unlockAudio().then(()=>playCasino('click')); syncAudio(); updateMenu(); void save(); });
for(const kind of ['army', 'power'] as const) el('upgrade-' + kind).addEventListener('click', () => {
  const cost = upgradeCost(game.save[kind]),beforeArmy=startingArmy(game.save.army); if((kind==='army'&&beforeArmy>=START_CAP)||loading || systemPaused || game.phase !== 'ready' || game.save.coins < cost)return;
  game.save.coins -= cost; game.save[kind]++; game.reset(); world.rebuild(); updateMenu(); void save(); void unlockAudio().then(()=>{if(game.phase==='ready')playCasino('multiplier');}); toast(kind === 'army' ? t('✦ +{n} TRUPPE INIZIALI',{n:startingArmy(game.save.army)-beforeArmy}) : t('✦ POTENZA AUMENTATA'),false,true);
});
for(const mode of ['base',...WEAPON_MODES] as const)el('weapon-'+mode).addEventListener('click',()=>{
  if(loading||systemPaused||game.phase!=='ready')return;
  if(mode!=='base'&&(!weaponUnlocked(game.save,mode)||(!trialAvailable(game.save,mode)&&game.save.coins<RUN_WEAPON_COST[mode])))return;
  selectedWeapon=mode==='base'?undefined:mode;selectedTrial=mode!=='base'&&trialAvailable(game.save,mode);updateMenu();
});
for(const [id,lane] of [['lane-left',-1],['lane-right',1]] as const)el(id).addEventListener('click',()=>{if(!systemPaused&&game.phase==='playing')game.selectLane(lane);});
canvas.addEventListener('pointerdown', event => { if(systemPaused || game.phase !== 'playing' || pointer!==null)return; pointer = event.pointerId; lastPointerX = event.clientX; lastPointerY = event.clientY; canvas.setPointerCapture(event.pointerId);game.selectLane(event.clientX<canvas.clientWidth/2?-1:1); });
canvas.addEventListener('pointermove', event => { if(systemPaused || pointer !== event.pointerId || game.phase !== 'playing')return; const dx=event.clientX-lastPointerX;if(Math.abs(dx)>12){game.selectLane(dx<0?-1:1);lastPointerX=event.clientX;} game.targetOffset = Math.max(-MANEUVER_BACK, Math.min(MANEUVER_FORWARD, game.targetOffset - (event.clientY - lastPointerY) * world.inputDepth / canvas.clientHeight)); lastPointerY = event.clientY; });
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{pointer=null;});
window.addEventListener('keydown', event => { if(systemPaused||languagePicker.open)return; if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','a','A','d','D','w','W','s','S'].includes(event.key) && game.phase==='playing'){event.preventDefault();keys.add(event.key.toLowerCase());} if(event.key==='Escape'){if(armoryOpen()&&el('pause-screen').hidden)closeArmory();else if(game.phase==='playing'||game.phase==='overrun')pause();else resume();} });
window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
// YouTube owns lifecycle events in Playables; browser visibility is only a local fallback.
if (!platform.cloud) {
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if(document.hidden)pause(); });
}
function systemPause() {
  if (systemPaused) return;
  systemPaused = true;
  focusBeforeSystemPause = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  document.body.inert = true;
  keys.clear(); pointer = null;
  clearTimeout(toastTimer); el('toast').classList.remove('visible');
  world.engine.stopRenderLoop(renderFrame);
  syncAudio();
  if (!loading) void save();
}
function systemResume() {
  if (!systemPaused) return;
  systemPaused = false;
  document.body.inert = false;
  resetDelta = true;
  world.engine.runRenderLoop(renderFrame);
  syncAudio();
  focusBeforeSystemPause?.focus({ preventScroll: true });
}
try {
  world = new World(canvas, game); updateMenu(); el('sound').hidden = platform.cloud;
  let first = true, time = 0;
  renderFrame = () => {
    if(systemPaused)return;
    const dt = resetDelta || game.phase === 'paused' ? 0 : Math.min(world.engine.getDeltaTime() / 1000, .05);
    resetDelta = false; time += dt;
    if(game.phase==='playing'){
      if(keys.has('arrowleft') || keys.has('a'))game.selectLane(-1);
      if(keys.has('arrowright') || keys.has('d'))game.selectLane(1);
      const vertical = Number(keys.has('arrowup') || keys.has('w')) - Number(keys.has('arrowdown') || keys.has('s'));
      if(vertical)game.targetOffset=Math.max(-MANEUVER_BACK,Math.min(MANEUVER_FORWARD,game.targetOffset+vertical*MANEUVER_SPEED*dt));
      game.update(dt);
      el('lane-left').classList.toggle('selected',game.targetX<0);el('lane-right').classList.toggle('selected',game.targetX>0);
      el('ammo-count').textContent=String(game.ammo);el('ammo-fill').style.width=`${game.ammo/AMMO_CAPACITY*100}%`;
      el('ammo-stat').classList.toggle('low',game.ammo<=AMMO_LOW);el('ammo-stat').classList.toggle('empty',game.ammo===0);
      el('ammo-label').textContent=t(game.ammo===0?'ARMA SCARICA':game.ammo<=AMMO_LOW?'POCHE MUNIZIONI':'MUNIZIONI');
      el('ammo-stat').setAttribute('aria-label',t('Munizioni: {n} su {max}',{n:game.ammo,max:AMMO_CAPACITY}));
      el('army').textContent=String(game.soldiers);el('kills').textContent=String(game.kills);el('progress-label').textContent=clockTime(game.elapsed);el('round-label').textContent=t('ONDATA {n}',{n:game.round});
      el('army-stat').setAttribute('aria-label',`${t('TRUPPE')}: ${game.soldiers}`);
      el('kills-stat').setAttribute('aria-label',`${t('ELIMINATI')}: ${game.kills}`);
      el('defense-status').setAttribute('aria-label',t('CUORI · {n}/3',{n:game.defense}));
      el('defense-status').classList.toggle('critical',game.defense<=1);
      el('defense-status').querySelectorAll('svg').forEach((icon,i)=>icon.classList.toggle('empty',i>=game.defense));
    }
    if(game.phase==='overrun'){game.update(dt);el('army').textContent=String(game.soldiers);el('army-stat').setAttribute('aria-label',`${t('TRUPPE')}: ${game.soldiers}`);}
    let frameLoss=0;
    for(const event of game.events){
      const z=event.distance-game.distance+3;
      if(event.type==='wave'||event.type==='pressure'){if(audioAllowed()&&(event.type==='pressure'||event.text==='GIGANTE IN ARRIVO'))combatAudio.warning();}
      else if(event.type==='enemy-shot'){world.flash(event.x,.85,z,true);if(audioAllowed()&&(platform.cloud||!document.hidden))combatAudio.enemyShoot();}
      else if(event.type==='muzzle'){for(const muzzle of event.muzzles??[])world.flash(muzzle.x,muzzle.y,muzzle.distance-game.distance+3);}
      else if(event.type==='shot'){for(const muzzle of event.muzzles??[])world.flash(muzzle.x,muzzle.y,muzzle.distance-game.distance+3);if(audioAllowed() && (platform.cloud || !document.hidden))combatAudio.shoot();}
      else if(event.type==='gate'){
        if(!event.rejected){world.burst(event.x,z,(event.gain??0)<0?'red':'blue',16);if((event.gain??0)>0)world.reinforcementPulse(event.x,z);playCasino(event.multiplier?'multiplier':'bonus');}}
      else if(event.type==='hit'){world.impact(event.x,z);if(audioAllowed())combatAudio.impact();}
      else if(event.type==='obstacle'){world.burst(event.x,z,'red',18);}
      else if(event.type==='tutorial'){void save();}
      else if(event.type==='ability'){world.burst(event.x,z,'yellow',20);playCasino('bonus');}
      else if(event.type==='heart'){flash('heart-hit');restartAnimation(el('defense-status'),'hit');navigator.vibrate?.([90,40,90]);world.burst(event.x,z,'red',10);if(audioAllowed())combatAudio.warning();}
      else if(event.type==='rescue'){flash('rescue');world.burst(event.x,z,'blue',28);navigator.vibrate?.(60);playCasino('multiplier');}
      else if(event.type==='breach'){navigator.vibrate?.(250);keys.clear();pointer=null;el('lane-controls').hidden=true;world.burst(event.x,z,'red',6);if(audioAllowed())combatAudio.warning();}
      else if(event.type==='airdrop'){if(audioAllowed())combatAudio.warning();}
      else if(event.type==='crate-break'){world.breakCrate(event.x,z);}
      else if(event.type==='ammo'){world.burst(event.x,z,'green',8);toast(t('+{n} MUNIZIONI',{n:event.gain??0}));if(audioAllowed())combatAudio.click();}
      else if(event.type==='ammo-empty'){toast(t('Arma scarica! Raccogli le casse di munizioni.'),false,false,2400);}
      else if(event.type==='pickup'){world.burst(event.x,z,'blue',5);if(audioAllowed())combatAudio.click();}
      else if(event.type==='gate-grow'){world.impact(event.x,z);}
      else if(event.type==='barricade-hit'){world.impact(event.x,z);}
      else if(event.type==='barricade-break'){world.explosion(event.x,z);world.breakCrate(event.x,z,'yellow');world.burst(event.x,z,'white',18);navigator.vibrate?.(event.text==='shot'?60:[80,40,80]);if(audioAllowed()){combatAudio.explosion();if(event.text!=='shot')combatAudio.warning();}}
      else if(event.type==='drop-land'||event.type==='entry-land'){world.burst(event.x,z,'yellow',4);}
      else if(event.type==='drop-contact'&&event.fallen){world.enemyCrowd.fall([{id:event.fallen.id,x:event.x,z,scale:event.fallen.scale}]);world.burst(event.x,z,'yellow',3);}
      else if(event.type==='powerup'){world.burst(event.x,z,'yellow',16);world.reinforcementPulse(world.player.position.x,world.player.position.z);playCasino('bonus');}
      else if(event.type==='explosion'){world.explosion(event.x,z);if(!event.silent&&audioAllowed())combatAudio.explosion();}
      else if(event.type==='kill'){if(event.victim)world.launchEnemy(event.victim.id,event.x,z,event.victim.scale,event.victim.blastX,event.victim.blastDistance-game.distance+3);else if(event.fallen){world.enemyCrowd.fall([{id:event.fallen.id,x:event.x,z,scale:event.fallen.scale}]);world.burst(event.x,z,'yellow',2);}}
      else if(event.type==='hurt'){world.squad.fall(event.casualties??[]);frameLoss+=event.loss??1;world.burst(event.x,z,'blue',2);}
      else if(event.type==='guard'){world.burst(event.x,z,'yellow',6);}
      else if(event.type==='round-clear'){openRoundShop();}
      else if(event.type==='end'){resultsPending=true;combatAudio.stop();}
    }
    if(frameLoss&&audioAllowed())combatAudio.impact(true);
    combatAudio.music(game.phase==='playing'&&audioAllowed()&&(platform.cloud||!document.hidden),Math.min(1,game.enemies.length/40+(game.enemies.some(e=>e.boss)?.5:0)+game.soldiers/150));
    game.events=[];world.update(game.phase==='paused'?0:dt,time);document.body.classList.toggle('fighting-giant',world.healthBars.size>0);world.scene.render();if(resultsPending&&!world.squad.pendingLosses){resultsPending=false;results();}if(first){first=false;platform.firstFrame();void load();}
  };
  world.engine.runRenderLoop(renderFrame);
  platform.callbacks(systemPause, systemResume, enabled => { platformAudio = enabled; syncAudio(); });
  if(import.meta.env.DEV)Object.assign(window,{__frontline:{game,world,combatAudio,get audioState(){return audio?.state;}}});
} catch(error) {
  console.error(error);el('play-label').textContent=t('GRAFICA NON DISPONIBILE');el('save-status').textContent=t('Il browser non riesce ad avviare WebGL. Prova con un browser aggiornato.');
}
