/* Light copy of ../js/core/util.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
import {LOCALE} from './i18n.js';
export const $=s=>document.querySelector(s);
export const nf=new Intl.NumberFormat('hr-HR',{minimumFractionDigits:2,maximumFractionDigits:2});
export const eur=n=>(n>0?'+':n<0?'−':'')+nf.format(Math.abs(n))+' EUR';
export const money=n=>(n<0?'−':'')+nf.format(Math.abs(n))+' EUR';
// Amount with a currency code (savings, foreign sub-accounts) and a percentage with a decimal comma
export const ccyAmt=(n,c)=>`${nf.format(n)} ${c}`;
export const pctTxt=n=>`${Number(n).toFixed(2).replace('.',',')} %`;
export const pad=n=>String(n).padStart(2,'0');
export const toIso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
export const fromIso=s=>{const p=s.split('-').map(Number);return new Date(p[0],p[1]-1,p[2],12);};
export const addDays=(s,n)=>{const d=fromIso(s);d.setDate(d.getDate()+n);return toIso(d);};
export const lastDay=(y,m0)=>toIso(new Date(y,m0+1,0,12));
export const shortDate=s=>{const d=fromIso(s);return `${d.getDate()}. ${d.getMonth()+1}.`;};
export const fmtLong=s=>new Intl.DateTimeFormat(LOCALE,{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(fromIso(s));
export function plural(n,one,few,many){const a=n%10,b=n%100;if(a===1&&b!==11)return one;if(a>=2&&a<=4&&(b<10||b>=20))return few;return many;}
export const r2=n=>Math.round(n*100)/100;

// Mock "today" and clock: the date is fixed, the time starts at 14:45 and runs in real time
export const TODAY='2026-11-27';
// Start of the mock clock; store.js shifts it so time keeps running after a page reload
let CLOCK0=Date.now();
// Clock offset: elapsedMs is the time the mock clock has already counted (saved in the store)
export function setClock(elapsedMs){CLOCK0=Date.now()-elapsedMs;}
export const clockElapsed=()=>Date.now()-CLOCK0;
export const nowHM=()=>{const m=14*60+45+Math.floor((Date.now()-CLOCK0)/60000);return `${pad(Math.floor(m/60)%24)}:${pad(m%60)}`;};
export const nowHMS=()=>{const s=(14*60+45)*60+Math.floor((Date.now()-CLOCK0)/1000);return `${pad(Math.floor(s/3600)%24)}:${pad(Math.floor(s/60)%60)}:${pad(s%60)}`;};
export const nowTs=()=>`${TODAY} ${nowHMS()}`;
// Fetch of a repository file that must be current (documentation, styles.css): the query string bypasses every cache on the
// way (browser, a forwarding proxy such as the Codespaces port, the GitHub Pages CDN), no-store keeps it out of the browser cache
export const fetchFresh=p=>fetch(`${p}${p.includes('?')?'&':'?'}v=${Date.now()}`,{cache:'no-store'});
export const USER='MARKO HORVAT'; // signed-in user (authorised person), written to order history
