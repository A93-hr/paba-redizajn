/* Light copy of ../js/ui/tema-nacrt.js in the advanced version: Light keeps its theme draft in its own setting lightThemeDraft, so it never changes the advanced version. */
/* Theme draft from the theme editor, applied to the whole app: one <style> with the overridden tokens (draftCss), kept as a
   display setting 'themeDraft' (survives "Vrati demo podatke"). While a draft is active a small link "Nacrt teme" leads
   back to the editor. baseTheme() reads the original token values from the loaded styles with the draft switched off. */
import {getSetting,setSetting} from '../core/store.js';
import {COLOR_TOKENS,RADIUS_KEYS,draftCss,normColor,normRadius} from '../core/tema.js';
const STYLE_ID='themeDraftCss';
export const getDraft=()=>getSetting('lightThemeDraft',null);
const isEmpty=d=>!d||(!Object.keys(d.light||{}).length&&!Object.keys(d.dark||{}).length&&!Object.keys(d.shared||{}).length&&!d.radius&&!d.nav);
function styleEl(){let s=document.getElementById(STYLE_ID);if(!s){s=document.createElement('style');s.id=STYLE_ID;document.head.appendChild(s);}return s;}
function tag(on){
  let a=document.getElementById('themeDraftTag');
  if(on&&!a){document.body.insertAdjacentHTML('beforeend','<a class="theme-draft-tag" id="themeDraftTag" href="#/dev/stil/tema"><i class="ti ti-palette" aria-hidden="true"></i>Nacrt teme</a>');}
  else if(!on&&a)a.remove();
}
export function applyDraft(d){const on=!isEmpty(d);styleEl().textContent=on?draftCss(d):'';tag(on);}
// Saves the draft (an empty draft removes it) and applies it at once
export function setDraft(d){const v=isEmpty(d)?null:d;setSetting('lightThemeDraft',v);applyDraft(v);}
// Original theme values from styles.css: the draft style is disabled while the tokens of both themes are read
export function baseTheme(){
  const h=document.documentElement,was=h.dataset.theme,s=styleEl(),dis=s.disabled;s.disabled=true;
  const read=th=>{h.dataset.theme=th;const cs=getComputedStyle(h);return Object.fromEntries(COLOR_TOKENS.map(k=>[k,normColor(cs.getPropertyValue(k))||'#000000']));};
  const cs=getComputedStyle(h),out={light:read('light'),dark:read('dark'),shared:Object.fromEntries(RADIUS_KEYS.map(k=>[k,normRadius(cs.getPropertyValue(k))||'8px']))};
  if(was)h.dataset.theme=was;else delete h.dataset.theme;
  s.disabled=dis;return out;
}
applyDraft(getDraft());
