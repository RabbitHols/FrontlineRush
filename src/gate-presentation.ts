import {t,troopCount} from './i18n';
import {WEAPONS,WEAPON_DURATION,type GateChoice} from './weapons';
export function gateCopy(choice:GateChoice,army:number){
  const weapon=choice.weapon?WEAPONS[choice.weapon]:undefined;
  return {
    title:weapon?t(weapon.label):t('Rinforzi'),
    cost:choice.op+troopCount(choice.value),
    detail:weapon?(army<=choice.value?t('SERVONO {n} SOLDATI',{n:choice.value+1}):t(weapon.detail)+' · '+t('{n} s',{n:WEAPON_DURATION})):t('FINO A 50 SOLDATI'),
    unavailable:!!weapon&&army<=choice.value,
  };
}
