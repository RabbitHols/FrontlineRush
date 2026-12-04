import it from './locales/it.json';
import en from './locales/en.json';
import es from './locales/es.json';
import pt from './locales/pt-BR.json';
import fr from './locales/fr.json';
import de from './locales/de.json';
import ru from './locales/ru.json';
import zh from './locales/zh-Hans.json';
import ja from './locales/ja.json';
import ko from './locales/ko.json';
export const catalogs:Record<string,Record<string,string>>={it,en,es,'pt-BR':pt,fr,de,ru,'zh-Hans':zh,ja,ko};
export const languages:Record<string,string>={it:'Italiano',en:'English',es:'Español','pt-BR':'Português (Brasil)',fr:'Français',de:'Deutsch',ru:'Русский','zh-Hans':'简体中文',ja:'日本語',ko:'한국어'};
export function resolveLocale(preferences:readonly string[]){
  for(const preference of preferences){const code=preference.toLowerCase().replaceAll('_','-');
    if(code.startsWith('zh'))return 'zh-Hans';
    if(code.startsWith('pt'))return 'pt-BR';
    const base=code.split('-')[0];if(Object.hasOwn(catalogs,base))return base;
  }return 'en';
}
let locale='en';
export function setLocale(value:string){locale=Object.hasOwn(catalogs,value)?value:'en';}
export function getLocale(){return locale;}
export function t(source:string,params:Record<string,string|number>={}){
  const text=catalogs[locale][source]??en[source as keyof typeof en]??source;
  return text.replace(/\{(\w+)\}/g,(token,key)=>params[key]===undefined?token:String(params[key]));
}
/** Register only original static copy; game-owned counters and messages remain explicit t() calls. */
export function bindStaticText(root:HTMLElement){
  const entries:(()=>void)[]=[];
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
    const node=walker.currentNode as Text,raw=node.data,source=raw.trim();
    if(Object.hasOwn(en,source))entries.push(()=>{node.data=raw.replace(source,t(source));});
  }
  for(const node of Array.from(root.querySelectorAll<HTMLElement>('*')))for(const attr of ['aria-label','title']){
    const source=node.getAttribute(attr);if(source&&Object.hasOwn(en,source))entries.push(()=>node.setAttribute(attr,t(source)));
  }
  return ()=>{for(const update of entries)update();document.documentElement.lang=locale;
    document.title=t('Frontline Rush — Guida la tua squadra');
    document.querySelector('meta[name="description"]')?.setAttribute('content',t('Due corsie. Evita i muri e scegli il percorso tra bonus e sbarre.'));
  };
}

export function troopCount(n:number){
  if(locale==='ru'){const form=new Intl.PluralRules('ru').select(n);return `${n} ${form==='one'?'БОЕЦ':form==='few'?'БОЙЦА':'БОЙЦОВ'}`;}
  return `${n} ${t(n===1?'TRUPPA':'TRUPPE')}`;
}
