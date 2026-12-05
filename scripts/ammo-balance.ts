import {Game,freshSave} from '../src/game';
const results=[];
for(const seed of [11,23,42,81,997,1257]){
 const g=new Game(freshSave(),seed);g.start(undefined,{rounds:true});
 let empty=0,collected=0,firstEmpty:number|undefined,nextDecision=0;
 while(g.phase!=='lost'&&g.elapsed<150){
  if(g.phase==='shopping'){const offer=g.shopOffers.find(o=>o.id==='power'&&o.price<=g.roundCoins);if(offer)g.buyRoundOffer(offer.id);else g.skipRoundShop();continue;}
  if(g.elapsed>=nextDecision&&g.phase==='playing'){
   nextDecision=g.elapsed+.2;
   const target=g.enemies.filter(e=>!e.dead&&!e.escaped&&!e.entry&&!e.caged&&e.distance>g.playerDistance).sort((a,b)=>a.distance-b.distance)[0];
   const ammo=g.ammoPickups.find(p=>!p.taken&&p.distance-g.playerDistance>0&&p.distance-g.playerDistance<14);
   const gate=g.gates.find(p=>!p.passed&&p.distance-g.playerDistance<14),barrier=g.barricades[0];
   let lane=target?.lane??g.lane;
   if(gate&&(!target||target.distance-g.playerDistance>20)){
    const value=(c:typeof gate.left)=>c.op==='×'?g.soldiers*c.value:c.op==='+'?g.soldiers+c.value:g.soldiers-c.value;
    lane=value(gate.left)>=value(gate.right)?-1:1;
   }
   if(barrier&&!target)lane=barrier.distance-g.playerDistance>36?-barrier.lane as -1|1:barrier.lane;
   if(ammo&&g.ammo<=90)lane=ammo.lane;
   g.selectLane(lane);
  }
  g.update(1/30);
  if(g.ammo===0&&g.phase==='playing'){empty+=1/30;firstEmpty??=g.elapsed;}
  collected+=g.events.filter(e=>e.type==='ammo').length;g.events=[];
 }
 results.push({seed,dry:g.ammoSupply.dry,seconds:+g.elapsed.toFixed(1),round:g.round,collected,emptySeconds:+empty.toFixed(1),firstEmpty:firstEmpty&&+firstEmpty.toFixed(1),ammo:g.ammo,outcome:g.phase});
}
console.log(JSON.stringify(results,null,2));
