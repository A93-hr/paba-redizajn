/* Light copy of ../js/core/jrr.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
/* Mock lookup in the Jedinstveni registar računa (JRR, FINA): for a Croatian IBAN of a business account (account number
   after the VBDI starting with 11–20) it returns the account holder's name and address after a short delay, as a real
   registry call would. Own accounts return the owner, known counterparties their name and city; street and house number
   are derived from the IBAN, so the same IBAN always gives the same (fictional) data. */
import {CP,CP_CITY} from './seed.js';
import {ACCOUNTS} from './store.js';
import {OWNERS} from '../lib/docs.js';
export const JRR_DELAY=600;
const STREETS=['Ulica grada Vukovara','Savska cesta','Radnička cesta','Ulica kneza Branimira','Zagrebačka ulica','Industrijska ulica','Obrtnička ulica','Ulica Ivana Lučića','Strojarska cesta','Poduzetnička zona'];
const NAMES=['Adriatik trgovina d.o.o.','Sjever-Jug usluge d.o.o.','Kvarner servis d.o.o.','Panonija prijevoz d.o.o.','Dalmacija gradnja d.o.o.','Zagorje drvo j.d.o.o.','Lika agro d.o.o.','Istra soft d.o.o.'];
const CITIES=[['10000','Zagreb'],['21000','Split'],['51000','Rijeka'],['31000','Osijek'],['42000','Varaždin'],['23000','Zadar'],['52100','Pula'],['40000','Čakovec']];
const ZIPS={Zagreb:'10000',Split:'21000',Rijeka:'51000',Osijek:'31000',Varaždin:'42000',Samobor:'10430',Pula:'52100','Zaprešić':'10290',Sinj:'21230','Čakovec':'40000',Zadar:'23000',Sesvete:'10360'};
const hash=s=>[...s].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7);
// Business accounts: HR IBAN whose account number (after the 7-digit VBDI) starts with 11–20
export function isLegalIban(iban){
  const raw=String(iban||'').replace(/\s/g,'').toUpperCase();
  if(!/^HR\d{19}$/.test(raw))return false;
  const p=+raw.slice(11,13);return p>=11&&p<=20;
}
export function jrrLookup(iban){
  const raw=String(iban||'').replace(/\s/g,'').toUpperCase();
  return new Promise(res=>setTimeout(()=>{
    if(!isLegalIban(raw))return res(null);
    const h=hash(raw),street=STREETS[h%STREETS.length],bno=String(1+h%140);
    const own=ACCOUNTS.find(a=>a.iban.replace(/\s/g,'')===raw);
    if(own){const O=OWNERS[own.owner]||OWNERS.firma;return res({name:O.name,street:O.street,bno:O.no,zip:O.zip,city:O.city,ctry:'HR'});}
    const known=Object.entries(CP).find(([n,i])=>i.replace(/\s/g,'')===raw&&!/vlastiti/.test(n));
    if(known){const city=CP_CITY[known[0]]||'Zagreb';return res({name:known[0],street,bno,zip:ZIPS[city]||'10000',city,ctry:'HR'});}
    const [zip,city]=CITIES[(h>>4)%CITIES.length];
    res({name:NAMES[(h>>8)%NAMES.length],street,bno,zip,city,ctry:'HR'});
  },JRR_DELAY));
}
