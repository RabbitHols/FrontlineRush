import {getLocale,languages,t} from './i18n';
const flags:Record<string,string>={it:'🇮🇹',en:'🇬🇧',es:'🇪🇸','pt-BR':'🇧🇷',fr:'🇫🇷',de:'🇩🇪',ru:'🇷🇺','zh-Hans':'🇨🇳',ja:'🇯🇵',ko:'🇰🇷'};
export function languageMenu(onSelect:(code:string)=>void,onToggle:(open:boolean)=>void){
 const root=document.querySelector<HTMLElement>('.language-picker')!,button=document.querySelector<HTMLButtonElement>('#language-toggle')!,menu=document.querySelector<HTMLElement>('#language-menu')!;
 const options=Object.entries(languages).map(([code,name])=>{
  const option=document.createElement('button');option.type='button';option.dataset.locale=code;option.role='menuitemradio';option.tabIndex=-1;
  const flag=document.createElement('span');flag.textContent=flags[code];flag.setAttribute('aria-hidden','true');
  const label=document.createElement('span');label.textContent=name;option.append(flag,label);
  option.addEventListener('click',()=>{onSelect(code);sync();close();});menu.append(option);return option;
 });
 function sync(disabled=false){
  const code=getLocale();button.disabled=disabled;
  button.querySelector('.language-flag')!.textContent=flags[code];button.querySelector('.language-name')!.textContent=code==='pt-BR'?'Português':languages[code];
  button.setAttribute('aria-label',`${t('Lingua')}: ${languages[code]}`);button.title=languages[code];menu.setAttribute('aria-label',t('Lingua'));
  for(const option of options)option.setAttribute('aria-checked',String(option.dataset.locale===code));
 }
 function close(focus=true){if(menu.hidden)return;menu.hidden=true;button.setAttribute('aria-expanded','false');onToggle(false);if(focus)button.focus();}
 function open(){if(button.disabled)return;menu.hidden=false;button.setAttribute('aria-expanded','true');onToggle(true);options.find(o=>o.dataset.locale===getLocale())?.focus();}
 button.addEventListener('click',()=>menu.hidden?open():close());
 root.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!menu.hidden){event.preventDefault();event.stopPropagation();close();return;}
  if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
   event.preventDefault();event.stopPropagation();if(menu.hidden){open();return;}
   const index=options.indexOf(document.activeElement as HTMLButtonElement);
   options[event.key==='Home'?0:event.key==='End'?options.length-1:(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length].focus();
  }
  if(event.key==='Tab')close(false);
 });
 document.addEventListener('pointerdown',event=>{if(!root.contains(event.target as Node))close(false);});
 sync(true);return {sync,close,get open(){return !menu.hidden;}};
}
