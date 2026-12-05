export const WEAPON_DURATION=20;
export const WEAPONS={
  grenade:{label:'LANCIABOMBE',detail:'ESPLOSIONI AD AREA',damage:6,targets:1,retention:1,interval:1.1,range:36,pellets:1,spread:0,model:'l'},
  piercing:{label:'PERFORANTI',detail:'3 BERSAGLI',damage:1,targets:3,retention:.75,interval:.22,range:40,pellets:1,spread:0,model:'e'},
  heavy:{label:'COLPI PESANTI',detail:'DANNO ×2',damage:2,targets:1,retention:1,interval:.22,range:40,pellets:1,spread:0,model:'g'},
  rapid:{label:'MITRAGLIATORE',detail:'RAPIDO · CORTA GITTATA',damage:.7,targets:1,retention:1,interval:.11,range:20,pellets:1,spread:0,model:'b'},
  shotgun:{label:'FUCILE A POMPA',detail:'3 PALLINI · RAVVICINATO',damage:2.8,targets:1,retention:1,interval:.44,range:14,pellets:3,spread:3,model:'j'},
  sniper:{label:'CECCHINO',detail:'LENTO · DANNO ×5',damage:5,targets:1,retention:1,interval:.66,range:55,pellets:1,spread:0,model:'r'},
} as const;
export type WeaponMode=keyof typeof WEAPONS;
export const WEAPON_MODES=Object.keys(WEAPONS) as WeaponMode[];
/** grow: the maximum a growing gate reaches when shot; charge counts hits toward the next +1. */
export type GateChoice={op:string;value:number;weapon?:WeaponMode;grow?:number;charge?:number};
/** Coins charged once on starting a run; never a permanent unlock. */
export const RUN_WEAPON_COST:Record<WeaponMode,number>={piercing:60,heavy:80,rapid:35,shotgun:45,sniper:65,grenade:90};
