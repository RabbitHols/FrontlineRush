export type WeaponMode='piercing'|'heavy';
export const WEAPON_DURATION=20;
export const WEAPONS={
  piercing:{label:'PERFORANTI',detail:'3 BERSAGLI',damage:1,targets:3,retention:.75},
  heavy:{label:'COLPI PESANTI',detail:'DANNO ×2',damage:2,targets:1,retention:1},
} as const;
export type GateChoice={op:string;value:number;weapon?:WeaponMode};
