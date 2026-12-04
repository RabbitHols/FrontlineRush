import {languageMenu} from './language-menu';
import {gateCopy} from './gate-presentation';
import {WEAPONS,WEAPON_DURATION,RUN_WEAPON_COST,WEAPON_MODES,type WeaponMode} from './weapons';
import {t,setLocale,getLocale,resolveLocale,troopCount,bindStaticText} from './i18n';
import './style.css';
import { Game, freshSave, upgradeCost } from './game';
import { World } from './world';
import { platform } from './platform';
import { ARMY_CAP, MANEUVER_BACK, MANEUVER_FORWARD, MANEUVER_SPEED, startingArmy } from './progression';
import { CombatAudio } from './combat-audio';
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
setLocale(resolveLocale(navigator.languages?.length?navigator.languages:[navigator.language]));
const translateStatic=bindStaticText(document.body);translateStatic();
const canvas = el<HTMLCanvasElement>('game');
const game = new Game(freshSave());
const combatAudio = new CombatAudio();
let world: World;
let selectedWeapon:WeaponMode|undefined;
let loading = true, failedLoad = false, platformAudio = platform.audioEnabled(), toastTimer = 0;
let audio: AudioContext | undefined;
let systemPaused = false;
let resultsPending=false,pressureNoticeUntil=0;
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
function toast(text: string, hurt = false, reward = false) { el('toast').textContent = text; el('toast').style.color = hurt ? '#ff967b' : reward ? '#ffdc7f' : '#9aefbd'; el('toast').classList.toggle('casino-reward',reward); el('toast').classList.add('visible'); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => el('toast').classList.remove('visible'), 950); }
function updateMenu() {
  const s = game.save;
  for(const mode of ['base',...WEAPON_MODES] as const){
    const button=el<HTMLButtonElement>('weapon-'+mode),selected=(selectedWeapon??'base')===mode;
    button.disabled=loading||(mode!=='base'&&s.coins<RUN_WEAPON_COST[mode]);
    button.setAttribute('aria-pressed',String(selected));
    button.querySelector('b')!.textContent=mode==='base'?t('Blaster base'):t(WEAPONS[mode].label);
    button.querySelector('small')!.textContent=mode==='base'?t('Gratis'):t(WEAPONS[mode].detail);
    button.querySelector('strong')!.textContent=mode==='base'?'✦ 0':`✦ ${RUN_WEAPON_COST[mode]}`;
  }
  el('armory-note').textContent=t('Vale per una corsa. Paghi quando inizi.');
  if(!loading)el('play-label').textContent=selectedWeapon?t('ACQUISTA E INIZIA · {n}',{n:RUN_WEAPON_COST[selectedWeapon]}):t('INIZIA LA CORSA');
  el('coins').textContent = String(s.coins); el('level-label').textContent = t('ENDLESS');
  el('army-tier').textContent = t('{n} truppe iniziali',{n:startingArmy(s.army)}); el('power-tier').textContent = t('Danno livello {n}',{n:s.power+1});
  for (const kind of ['army', 'power'] as const) {const capped=kind==='army'&&startingArmy(s.army)>=ARMY_CAP;el(kind + '-cost').textContent=capped?t('MAX'):String(upgradeCost(s[kind]));el<HTMLButtonElement>('upgrade-' + kind).disabled=loading||capped||s.coins<upgradeCost(s[kind]);}
  el('best-time').textContent=clockTime(s.bestTime);el('best-wave').textContent=String(s.bestWave);el('best-kills').textContent=String(s.best);
  el('stage-detail').textContent=t('Difendi entrambe le corsie. Spara ai power-up per sbloccarli.');
  el('sound').textContent = s.sound ? '♪' : '♫̸'; el('sound').setAttribute('aria-label', s.sound ? t('Disattiva audio') : t('Attiva audio')); el('sound').setAttribute('aria-pressed', String(s.sound));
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
function start() {
  if (failedLoad) { void load(); return; }
  if (loading || systemPaused) return;
  languagePicker.close(false);
  if(!game.start(selectedWeapon)){toast(t('Monete insufficienti'),true);return;}
  selectedWeapon=undefined;updateMenu();void save();
  void unlockAudio().then(()=>{if(game.phase==='playing')playCasino('click');}); el('home').hidden = true; el('footer').hidden = true; el('hud').hidden = false; el('pause').hidden = false; el('play-hint').hidden = false; el('maneuver').hidden = false;el('lane-controls').hidden=false; document.body.classList.add('playing'); canvas.focus();
  el('mission').textContent = t('ONDATA 1');el('wave-status').textContent=t('CORSA ENDLESS');
}
function pause() { if (!systemPaused && game.phase === 'playing') { game.phase = 'paused'; keys.clear(); pointer = null; el('pause-screen').hidden = false; syncAudio(); } }
function resume() { if (!systemPaused && game.phase === 'paused') { game.phase = 'playing'; el('pause-screen').hidden = true; syncAudio(); } }
function home() {
  if(systemPaused)return;
  if(game.phase==='playing'||game.phase==='paused'){game.finish();void save();}
  resultsPending=false;pressureNoticeUntil=0;combatAudio.stop();keys.clear();pointer=null;game.reset();world.rebuild();
  el('home').hidden=false;el('footer').hidden=false;el('hud').hidden=true;el('pause').hidden=true;el('play-hint').hidden=true;el('maneuver').hidden=true;el('lane-controls').hidden=true;el('pause-screen').hidden=true;el('result').hidden=true;
  document.body.classList.remove('playing');updateMenu();
}
function results() {
  el('result-eyebrow').textContent=game.newRecord?t('NUOVO RECORD'):t('CORSA TERMINATA');
  el('result-title').innerHTML=clockTime(game.elapsed)+'<span>!</span>';
  el('result-description').textContent=t(game.endReason)||t('Ondata {wave} · {kills} eliminati. Potenzia la squadra e supera il tuo record.',{wave:game.wave,kills:game.kills});
  el('reward').textContent='+'+game.earned;el('result-kills').textContent=String(game.kills);el('result-medal').textContent=game.newRecord?'✦':'⌖';
  el('result').hidden=false;el('pause').hidden=true;el('play-hint').hidden=true;el('maneuver').hidden=true;el('lane-controls').hidden=true;updateMenu();void save();combatAudio.stop();if(game.newRecord&&game.elapsed>=20)playCasino('victory');
}

let languagePaused=false;
const languagePicker=languageMenu(code=>{
  if(loading||systemPaused)return;
  setLocale(code);game.save.locale=getLocale();translateStatic();updateMenu();world.refreshLanguage();void save();
},open=>{
  if(open&&game.phase==='playing'){languagePaused=true;game.phase='paused';keys.clear();pointer=null;syncAudio();}
  else if(!open&&languagePaused){languagePaused=false;if(game.phase==='paused'&&!systemPaused){game.phase='playing';resetDelta=true;syncAudio();}}
});
el('play').addEventListener('click', start); el('pause').addEventListener('click', pause); el('resume').addEventListener('click', resume); el('quit').addEventListener('click', home); el('continue').addEventListener('click', home);
document.querySelector('.brand')?.addEventListener('click', event => { event.preventDefault(); if(game.phase==='playing')pause(); else if(!loading)home(); });
el('sound').addEventListener('click', () => { if(loading || systemPaused)return; game.save.sound = !game.save.sound; void unlockAudio().then(()=>playCasino('click')); syncAudio(); updateMenu(); void save(); });
for(const kind of ['army', 'power'] as const) el('upgrade-' + kind).addEventListener('click', () => {
  const cost = upgradeCost(game.save[kind]),beforeArmy=startingArmy(game.save.army); if((kind==='army'&&beforeArmy>=ARMY_CAP)||loading || systemPaused || game.phase !== 'ready' || game.save.coins < cost)return;
  game.save.coins -= cost; game.save[kind]++; game.reset(); world.rebuild(); updateMenu(); void save(); void unlockAudio().then(()=>{if(game.phase==='ready')playCasino('multiplier');}); toast(kind === 'army' ? t('✦ +{n} TRUPPE INIZIALI',{n:startingArmy(game.save.army)-beforeArmy}) : t('✦ POTENZA AUMENTATA'),false,true);
});
for(const mode of ['base',...WEAPON_MODES] as const)el('weapon-'+mode).addEventListener('click',()=>{
  if(loading||systemPaused||game.phase!=='ready')return;
  if(mode!=='base'&&game.save.coins<RUN_WEAPON_COST[mode])return;
  selectedWeapon=mode==='base'?undefined:mode;updateMenu();
});
for(const [id,lane] of [['lane-left',-1],['lane-right',1],['gate-left',-1],['gate-right',1]] as const)el(id).addEventListener('click',()=>{if(!systemPaused&&game.phase==='playing')game.selectLane(lane);});
canvas.addEventListener('pointerdown', event => { if(systemPaused || game.phase !== 'playing' || pointer!==null)return; pointer = event.pointerId; lastPointerX = event.clientX; lastPointerY = event.clientY; canvas.setPointerCapture(event.pointerId);game.selectLane(event.clientX<canvas.clientWidth/2?-1:1); });
canvas.addEventListener('pointermove', event => { if(systemPaused || pointer !== event.pointerId || game.phase !== 'playing')return; const dx=event.clientX-lastPointerX;if(Math.abs(dx)>12){game.selectLane(dx<0?-1:1);lastPointerX=event.clientX;} game.targetOffset = Math.max(-MANEUVER_BACK, Math.min(MANEUVER_FORWARD, game.targetOffset - (event.clientY - lastPointerY) * world.inputDepth / canvas.clientHeight)); lastPointerY = event.clientY; });
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{pointer=null;});
window.addEventListener('keydown', event => { if(systemPaused||languagePicker.open)return; if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','a','A','d','D','w','W','s','S'].includes(event.key) && game.phase==='playing'){event.preventDefault();keys.add(event.key.toLowerCase());} if(event.key==='Escape'){if(game.phase==='playing')pause();else resume();} });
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
      el('maneuver-dot').style.bottom=`${(game.offset+MANEUVER_BACK)/(MANEUVER_FORWARD+MANEUVER_BACK)*100}%`;
      el('maneuver').classList.toggle('at-limit',Math.abs(game.offset+MANEUVER_BACK)<.05||Math.abs(game.offset-MANEUVER_FORWARD)<.05);
      el('lane-left').classList.toggle('selected',game.targetX<0);el('lane-right').classList.toggle('selected',game.targetX>0);
      el('army').textContent=String(game.soldiers);el('kills').textContent=String(game.kills);el('progress').style.width=Math.round(game.gateProgress*100)+'%';el('progress-label').textContent=clockTime(game.elapsed);el('mission').textContent=t('ONDATA {n}',{n:game.wave});
      el('play-hint').hidden=game.elapsed>8;
      if(game.elapsed>pressureNoticeUntil){const foe=game.enemies[0];el('wave-status').textContent=foe?`${foe.boss?t('GIGANTE'):t('NEMICI')} · ${foe.lane<0?t('SINISTRA'):t('DESTRA')}`:t('SCEGLI IL PROSSIMO PORTALE');el('wave-status').classList.toggle('danger',!!foe?.boss);}
    }
    const upcoming=game.gates.find(g=>!g.passed);
    el('gate-preview').hidden=game.phase!=='playing'||!upcoming||upcoming.distance-game.playerDistance>22;
    if(upcoming)for(const [id,lane,choice] of [['gate-left',-1,upcoming.left],['gate-right',1,upcoming.right]] as const){
      const button=el<HTMLButtonElement>(id),copy=gateCopy(choice,game.soldiers);
      button.querySelector('b')!.textContent=copy.title;button.querySelector('span')!.textContent=copy.cost;button.querySelector('small')!.textContent=copy.detail;
      button.className=(choice.weapon??'recruits')+(game.targetX*lane>0?' selected':'')+(copy.unavailable?' unavailable':'');
      button.setAttribute('aria-label',`${t(lane<0?'Corsia sinistra':'Corsia destra')}: ${copy.title}, ${copy.cost}, ${copy.detail}`);
    }
    el('giant-status').hidden=game.phase!=='playing'||!game.giantActive;
    if(game.giantActive)el('giant-status').textContent=t('GIGANTE')+' · '+t('{n} s',{n:game.giantSeconds});
    const weapon=game.activeWeapon;el('weapon-status').hidden=game.phase!=='playing'||!weapon;
    if(weapon){const label=t(WEAPONS[weapon].label)+' · '+(game.weaponSeconds>0?t('{n} s',{n:game.weaponSeconds}):t('Questa corsa'));if(el('weapon-status').textContent!==label)el('weapon-status').textContent=label;}
    let frameLoss=0,weaponGate=false;
    for(const event of game.events){
      const z=event.distance-game.distance+3;
      if(event.type==='wave'){if(audioAllowed()&&event.text==='GIGANTE IN ARRIVO')combatAudio.warning();el('wave-status').textContent=t(event.text??'');el('wave-status').classList.toggle('danger',event.text==='ASSALTO ELITE'||event.text==='GIGANTE IN ARRIVO');}
      else if(event.type==='pressure'){if(audioAllowed())combatAudio.warning();pressureNoticeUntil=game.elapsed+1.6;el('wave-status').textContent=t(event.text??'');el('wave-status').classList.add('danger');toast('⚠ '+t('FUOCO DI SBARRAMENTO'),true);}
      else if(event.type==='enemy-shot'){world.burst(event.x,z,'red',2);if(audioAllowed()&&(platform.cloud||!document.hidden))combatAudio.enemyShoot();}
      else if(event.type==='muzzle'){for(const muzzle of event.muzzles??[])world.flash(muzzle.x,muzzle.y,muzzle.distance-game.distance+3);}
      else if(event.type==='shot'){for(const muzzle of event.muzzles??[])world.flash(muzzle.x,muzzle.y,muzzle.distance-game.distance+3);if(audioAllowed() && (platform.cloud || !document.hidden))combatAudio.shoot();}
      else if(event.type==='gate'){
        if(event.weapon){weaponGate=true;toast(event.rejected?t('SOLDATI INSUFFICIENTI'):`${t(WEAPONS[event.weapon].label)} · ${t('{n} s',{n:WEAPON_DURATION})} · −${troopCount(-(event.gain??0))}`,!!event.rejected,!event.rejected);if(!event.rejected){world.burst(event.x,z,'yellow',20);playCasino('bonus');}continue;}
        const gained=event.gain??0;toast(gained>0?`✦ ${event.text} · +${troopCount(gained)}`:t('SQUADRA COMPLETA · 50 TRUPPE'),false,gained>0);world.burst(event.x,z,'yellow',20);playCasino(event.multiplier?'multiplier':'bonus');}
      else if(event.type==='hit'){world.burst(event.x,z,'cyan',3);if(audioAllowed())combatAudio.impact();}
      else if(event.type==='obstacle'){toast(t(event.text??''),true);world.burst(event.x,z,'red',18);}
      else if(event.type==='airdrop'){pressureNoticeUntil=game.elapsed+3;el('wave-status').textContent=t(event.text??'');el('wave-status').classList.add('danger');toast(t(event.text??''),true);if(audioAllowed())combatAudio.warning();}
      else if(event.type==='drop-land'){world.burst(event.x,z,'yellow',4);}
      else if(event.type==='drop-contact'&&event.fallen){world.enemyCrowd.fall([{id:event.fallen.id,x:event.x,z,scale:event.fallen.scale}]);world.burst(event.x,z,'red',3);}
      else if(event.type==='powerup'){toast(t(event.text??''),false,true);world.burst(event.x,z,'yellow',16);playCasino('bonus');}
      else if(event.type==='explosion'){world.explosion(event.x,z);if(!event.silent&&audioAllowed())combatAudio.explosion();}
      else if(event.type==='kill'){if(event.victim)world.launchEnemy(event.victim.id,event.x,z,event.victim.scale,event.victim.blastX,event.victim.blastDistance-game.distance+3);else if(event.fallen){world.enemyCrowd.fall([{id:event.fallen.id,x:event.x,z,scale:event.fallen.scale}]);world.burst(event.x,z,'red',3);}}
      else if(event.type==='hurt'){world.squad.fall(event.casualties??[]);frameLoss+=event.loss??1;world.burst(event.x,z,'red',2);}
      else if(event.type==='end'){resultsPending=true;combatAudio.stop();}
    }
    if(frameLoss){if(!weaponGate)toast(`−${troopCount(frameLoss)}`,true);if(audioAllowed())combatAudio.impact(true);}
    combatAudio.music(game.phase==='playing'&&audioAllowed()&&(platform.cloud||!document.hidden),Math.min(1,game.enemies.length/40+(game.enemies.some(e=>e.boss)?.5:0)+game.soldiers/150));
    game.events=[];world.update(game.phase==='paused'?0:dt,time);document.body.classList.toggle('fighting-giant',world.healthBars.size>0);world.scene.render();if(resultsPending&&!world.squad.pendingLosses){resultsPending=false;results();}if(first){first=false;platform.firstFrame();void load();}
  };
  world.engine.runRenderLoop(renderFrame);
  platform.callbacks(systemPause, systemResume, enabled => { platformAudio = enabled; syncAudio(); });
  if(import.meta.env.DEV)Object.assign(window,{__frontline:{game,world,combatAudio,get audioState(){return audio?.state;}}});
} catch(error) {
  console.error(error);el('play-label').textContent=t('GRAFICA NON DISPONIBILE');el('save-status').textContent=t('Il browser non riesce ad avviare WebGL. Prova con un browser aggiornato.');
}
