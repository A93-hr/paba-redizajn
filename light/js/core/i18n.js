/* Light copy of ../js/core/i18n.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
/* Localisation: dictionaries locales/hr.json and locales/en.json, loaded before any other module runs (top-level await), so
   t() works synchronously everywhere, also in constants evaluated at import. Croatian is the source and the fallback: a key
   missing in the chosen language falls back to hr, then to the key itself (with a console warning).
   The language is kept under its own localStorage key 'paba-lang' (read before the store exists; "Vrati demo podatke"
   keeps it); changing it reloads the page. Numbers, amounts and dd.mm.yyyy. dates stay in the Croatian format in both
   languages; only names of months and days follow LOCALE. Mock data (descriptions, counterparties, bank notices, request
   types) and the Dev section stay in Croatian.
   This module imports nothing, so every other module (util, seed, store) may import it. */
export const LANGS=[['hr','Hrvatski'],['en','English']];
const LANG_KEY='paba-lang';
const stored=(()=>{try{return localStorage.getItem(LANG_KEY);}catch(e){return null;}})();
export const lang=LANGS.some(l=>l[0]===stored)?stored:'hr';
// Locale for names of months and days (Intl); numbers keep hr-HR (util.js nf)
export const LOCALE=lang==='en'?'en-GB':'hr-HR';

// Fresh copy every time (the dictionaries change with the code; see fetchFresh in util.js)
async function load(l){
  try{const r=await fetch(`locales/${l}.json?v=${Date.now()}`,{cache:'no-store'});if(!r.ok)throw new Error(`HTTP ${r.status}`);return await r.json();}
  catch(e){console.error(`Rječnik locales/${l}.json nije učitan (${e.message}).`);return{};}
}
const [HR,CUR]=await Promise.all([load('hr'),lang==='hr'?null:load(lang)]);
const DICT=CUR||HR;

const lookup=(d,key)=>key.split('.').reduce((o,k)=>o&&typeof o==='object'?o[k]:undefined,d);
const warned=new Set();
function raw(key){
  let v=lookup(DICT,key);
  if(v===undefined&&DICT!==HR)v=lookup(HR,key);
  if(v===undefined){if(!warned.has(key)){warned.add(key);console.warn(`i18n: nema ključa ${key}`);}return key;}
  return v;
}
const fill=(s,p)=>p?String(s).replace(/\{(\w+)\}/g,(m,k)=>p[k]!==undefined?p[k]:m):s;
// Text for a key; {name} placeholders are filled from params. Values may be arrays (e.g. month names), returned as they are.
// The result is not escaped: params that come from data must be escaped by the caller (esc) when they go into HTML.
export function t(key,params){const v=raw(key);return Array.isArray(v)?v:typeof v==='object'?key:fill(v,params);}
// Plural forms: the value is an object keyed by Intl.PluralRules categories (hr: one, few, other; en: one, other);
// {n} is filled with the number
const PR=new Intl.PluralRules(lang==='en'?'en':'hr');
export function tp(key,n,params){
  const v=raw(key);if(!v||typeof v!=='object'||Array.isArray(v))return fill(v,Object.assign({n},params));
  const s=v[PR.select(n)]??v.other??v.many??Object.values(v)[0];
  return fill(s,Object.assign({n},params));
}
export const has=key=>lookup(DICT,key)!==undefined||lookup(HR,key)!==undefined;
export function setLang(l){if(!LANGS.some(x=>x[0]===l)||l===lang)return;try{localStorage.setItem(LANG_KEY,l);}catch(e){}location.reload();}

/* Static markup (index.html, <template>): data-i18n="key" sets the text and keeps child elements such as icons (the element's
   own text nodes are replaced by one); data-i18n-html="key" sets innerHTML (only for values with markup from our own files);
   data-i18n-attr="aria-label:key;title:key2" sets attributes. */
export function applyI18n(root){
  const r=root||document;
  r.querySelectorAll('[data-i18n]').forEach(el=>{
    const s=t(el.dataset.i18n);
    if(!el.children.length){el.textContent=s;return;}
    const txt=[...el.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim());
    if(txt.length){const o=txt[0].textContent;txt[0].textContent=(/^\s/.test(o)?' ':'')+s+(/\s$/.test(o)?' ':'');txt.slice(1).forEach(n=>n.remove());}
    else el.appendChild(document.createTextNode(s));
  });
  r.querySelectorAll('[data-i18n-html]').forEach(el=>{el.innerHTML=t(el.dataset.i18nHtml);});
  r.querySelectorAll('[data-i18n-attr]').forEach(el=>el.dataset.i18nAttr.split(';').forEach(p=>{const [a,k]=p.split(':').map(x=>x.trim());if(a&&k)el.setAttribute(a,t(k));}));
  r.querySelectorAll('template').forEach(tpl=>applyI18n(tpl.content));
}
document.documentElement.lang=lang;
applyI18n(document);
