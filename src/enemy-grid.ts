import type {Enemy} from './game';
import type {Lane} from './progression';
/** Spatial broad phase keeps one real projectile per troop affordable. */
export class EnemyGrid {
  private cells=new Map<string,Enemy[]>();
  constructor(enemies:Enemy[]){
    for(const enemy of enemies){
      if(enemy.dead)continue;const r=enemy.radius;
      for(let x=Math.floor((enemy.x-r)/2);x<=Math.floor((enemy.x+r)/2);x++)for(let z=Math.floor((enemy.distance-r)/2);z<=Math.floor((enemy.distance+r)/2);z++){
        const key=x+':'+z,bucket=this.cells.get(key);if(bucket)bucket.push(enemy);else this.cells.set(key,[enemy]);
      }
    }
  }
  firstHit(x:number,from:number,to:number,lane?:Lane,excluded:readonly number[]=[]){
    let hit:Enemy|undefined,nearest=Infinity;
    for(let z=Math.floor(from/2);z<=Math.floor(to/2);z++)for(const enemy of this.cells.get(Math.floor(x/2)+':'+z)??[]){
      if(enemy.dead||excluded.includes(enemy.id)||(lane!==undefined&&enemy.lane!==lane)||Math.abs(enemy.x-x)>enemy.radius)continue;
      const entry=enemy.distance-enemy.radius;
      if(from<=enemy.distance+enemy.radius&&to>=entry&&entry<nearest){hit=enemy;nearest=entry;}
    }
    return hit;
  }
}
