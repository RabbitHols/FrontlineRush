/**
 * Round-mode simulation with three bot players. Usage:
 *   node --import tsx scripts/round-director-sim.ts [srcDir] [runsPerProfile]
 * srcDir defaults to ../src, so the same bots can be run against an older checkout.
 * Bots: reaction time between lane decisions, chance of a wrong decision, and gate reading.
 * Bots do not dodge enemy fire; they approximate players, they do not replace playtests.
 */
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const src=resolve(process.argv[2]??new URL('../src',import.meta.url).pathname);
const runs=Number(process.argv[3]??30);
const {Game,freshSave}=await import(pathToFileURL(resolve(src,'game.ts')).href);
type Profile={name:string;reaction:number;mistake:number;readsGates:boolean};
const profiles:Profile[]=[
  {name:'esperto',reaction:.2,mistake:.03,readsGates:true},
  {name:'ragazzo',reaction:.55,mistake:.12,readsGates:true},
  {name:'principiante',reaction:.9,mistake:.25,readsGates:false},
];
const MAX=900,DT=1/30;
function rng(seed:number){let s=seed>>>0||1;return()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);}
function play(profile:Profile,seed:number){
  const g=new Game(freshSave(),seed),random=rng(seed*31+7);g.start(undefined,{rounds:true});
  let decideIn=0,firstHeart:number|undefined,hearts=0,lastDefense=g.defense,peak=g.soldiers,rescue=false,soldiersAt60:number|undefined;
  while(g.phase!=='lost'&&g.elapsed<MAX){
    if(g.phase==='shopping'){
      const offer=['power','recruits','weapon','guard'].map(id=>g.shopOffers.find((o:{id:string})=>o.id===id)).find((o:{price:number}|undefined)=>o&&o.price<=g.roundCoins);
      if(!offer||!g.buyRoundOffer(offer.id))g.skipRoundShop();continue;
    }
    decideIn-=DT;
    if(decideIn<=0&&g.phase==='playing'){
      decideIn=profile.reaction*(.7+.6*random());
      const ahead=g.enemies.filter((e:{dead:boolean;escaped?:boolean;caged?:boolean;entry?:unknown;distance:number})=>!e.dead&&!e.escaped&&!e.caged&&e.distance>g.playerDistance-.5).sort((a:{distance:number},b:{distance:number})=>a.distance-b.distance);
      const gate=g.gates.find((x:{passed:boolean;distance:number})=>!x.passed&&x.distance>g.playerDistance&&x.distance-g.playerDistance<16);
      let lane=ahead[0]?.lane??g.lane;
      if(profile.readsGates&&gate&&(!ahead[0]||ahead[0].distance-g.playerDistance>22)){
        const value=(c:{op:string;value:number;weapon?:string})=>c.weapon?-1:c.op==='×'?g.soldiers*c.value:c.op==='+'?g.soldiers+c.value:g.soldiers-c.value;
        lane=value(gate.left)>=value(gate.right)?-1:1;
      }
      // Horde finale: gate readers collect the corridor first, then shoot the barricade from range.
      const barricade=g.barricades[0] as {lane:-1|1;distance:number}|undefined;
      if(barricade&&!ahead[0]){const gap=barricade.distance-g.playerDistance;lane=profile.readsGates&&gap>(profile.reaction<.3?36:40)?-barricade.lane:barricade.lane;}
      if(random()<profile.mistake)lane=-lane;
      g.selectLane(lane);
    }
    g.update(DT);g.events=[];
    peak=Math.max(peak,g.soldiers);if(g.rescueUsed)rescue=true;
    if(soldiersAt60===undefined&&g.elapsed>=60)soldiersAt60=g.soldiers;
    if(g.defense<lastDefense){hearts+=lastDefense-g.defense;firstHeart??=g.elapsed;}lastDefense=g.defense;
  }
  return {cause:g.phase!=='lost'?'vivo':g.defense===0?'cuori':'soldati',seconds:g.elapsed,round:g.round,hearts,firstHeart,rescue,peak,soldiersAt60:soldiersAt60??g.soldiers,challenge:g.roundDirector?.challenge};
}
const median=(xs:number[])=>{const s=[...xs].sort((a,b)=>a-b);return s.length?s[Math.floor(s.length/2)]:NaN;};
const pct=(xs:number[],p:number)=>{const s=[...xs].sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.floor(s.length*p))];};
const clock=(s:number)=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
console.log(`src: ${src} · ${runs} partite per profilo · max ${MAX} s`);
for(const profile of profiles){
  const results=Array.from({length:runs},(_,i)=>play(profile,1000+i*17));
  const seconds=results.map(r=>r.seconds),rounds=results.map(r=>r.round);
  const first=results.map(r=>r.firstHeart).filter((x):x is number=>x!==undefined);
  const under60=results.filter(r=>r.seconds<60).length;
  const challenge=results.map(r=>r.challenge).filter((x):x is number=>typeof x==='number');
  console.log(`\n${profile.name.toUpperCase()}`);
  console.log(`  durata partita   mediana ${clock(median(seconds))}  (10° pct ${clock(pct(seconds,.1))}, 90° pct ${clock(pct(seconds,.9))})`);
  console.log(`  round raggiunto  mediana ${median(rounds)}  (min ${Math.min(...rounds)}, max ${Math.max(...rounds)})`);
  console.log(`  partite < 60 s   ${under60}/${runs}`);
  console.log(`  primo cuore perso mediana ${first.length?clock(median(first)):'mai'}  (${first.length}/${runs} partite ne perdono almeno uno)`);
  console.log(`  soldati al minuto 1  mediana ${median(results.map(r=>r.soldiersAt60))} · picco mediano ${median(results.map(r=>r.peak))}`);
  const causes=results.reduce((m:Record<string,number>,r)=>(m[r.cause]=(m[r.cause]??0)+1,m),{});
  console.log(`  fine partita     ${Object.entries(causes).map(([k,v])=>`${k} ${v}`).join(' · ')}  · brevi (<60 s): ${results.filter(r=>r.seconds<60).map(r=>r.cause).join(', ')||'nessuna'}`);
  if(challenge.length)console.log(`  sfida finale DDA  mediana ${median(challenge).toFixed(2)} · salvataggio usato ${results.filter(r=>r.rescue).length}/${runs}`);
}
