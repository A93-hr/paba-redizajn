/* Shared order rules for Novo plaćanje and Predlošci (and IBAN checks in quick pay and HUB-3):
   IBAN, OIB, payment reference, SWIFT/BIC, models, countries, SEPA area, purpose codes and saving templates.
   Extends COUNTRIES from lib/docs.js. */
import {CP,PURPOSE} from './seed.js';
import {getTemplates,saveTemplate,setTemplates} from './store.js';
import {pad,r2} from './util.js';
import {COUNTRIES} from '../lib/docs.js';
export const KNOWN=Object.entries(CP).filter(([n])=>!/vlastiti/.test(n));
export const fmtIban=s=>s.replace(/\s/g,'').toUpperCase().replace(/(.{4})/g,'$1 ').trim();
// Mod 97; known IBANs of mock counterparties (CP) always pass
export function ibanOk(s){
  s=s.replace(/\s/g,'').toUpperCase();
  if(KNOWN.some(([,i])=>i.replace(/\s/g,'')===s))return true;
  if(!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)||(s.startsWith('HR')&&s.length!==21))return false;
  let m=0;for(const ch of s.slice(4)+s.slice(0,4)){const v=/\d/.test(ch)?+ch:ch.charCodeAt(0)-55;m=(m*(v>9?100:10)+v)%97;}
  return m===1;
}
export function parseAmt(s){s=String(s).trim().replace(/\s/g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');const n=+s;return isFinite(n)?r2(n):NaN;}
export const PAY_COUNTRIES={HR:'Hrvatska',AT:'Austrija',BE:'Belgija',BG:'Bugarska',CY:'Cipar',CZ:'Češka',DK:'Danska',EE:'Estonija',FI:'Finska',FR:'Francuska',DE:'Njemačka',GR:'Grčka',HU:'Mađarska',IE:'Irska',IT:'Italija',LV:'Latvija',LT:'Litva',LU:'Luksemburg',MT:'Malta',NL:'Nizozemska',PL:'Poljska',PT:'Portugal',RO:'Rumunjska',SK:'Slovačka',SI:'Slovenija',ES:'Španjolska',SE:'Švedska',IS:'Island',LI:'Lihtenštajn',NO:'Norveška',CH:'Švicarska',GB:'Ujedinjeno Kraljevstvo',MC:'Monako',SM:'San Marino',AD:'Andora',VA:'Vatikan',BA:'Bosna i Hercegovina',RS:'Srbija',ME:'Crna Gora',MK:'Sjeverna Makedonija',AL:'Albanija',TR:'Turska',US:'Sjedinjene Američke Države',CA:'Kanada',CN:'Kina'};
// Mock list of SEPA countries (decides the payment type)
export const SEPA_CC=new Set(['HR','AT','BE','BG','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','CH','GB','MC','SM','AD','VA']);
Object.assign(COUNTRIES,PAY_COUNTRIES);
// ISO 20022 purpose codes (ExternalPurpose) and category purpose codes (ExternalCategoryPurpose) with Croatian labels; no FCOL, INTE or FCIN in categories
export const PURPOSE_CODES={COST:'Troškovi',SALA:'Plaća',SUPP:'Plaćanje dobavljaču',TAXS:'Porez',VATX:'PDV',RENT:'Najam',GDSV:'Kupnja robe i usluga',GDDS:'Kupnja robe',SCVE:'Kupnja usluga',PENS:'Mirovina',ELEC:'Električna energija',PHON:'Telefon',WTER:'Voda',GASB:'Plin',INSU:'Osiguranje',LOAN:'Kredit',INTC:'Prijenos unutar tvrtke',BONU:'Bonus',CHAR:'Donacija',GOVT:'Plaćanje državi',SSBE:'Socijalna davanja',DIVI:'Dividenda',OTHR:'Ostalo'};
export const CATEGORY_CODES={SALA:'Plaća',SUPP:'Plaćanje dobavljaču',TAXS:'Porez',VATX:'PDV',PENS:'Mirovina',INTC:'Prijenos unutar tvrtke',TRAD:'Trgovina',CASH:'Upravljanje gotovinom',DIVI:'Dividenda',GOVT:'Plaćanje državi',LOAN:'Kredit',SSBE:'Socijalna davanja',TREA:'Riznica',BONU:'Bonus',OTHR:'Ostalo'};
Object.assign(PURPOSE,PURPOSE_CODES,CATEGORY_CODES);
// 20 counties and the City of Zagreb (extra order data for a Croatian address)
export const HR_COUNTIES=['Zagrebačka','Krapinsko-zagorska','Sisačko-moslavačka','Karlovačka','Varaždinska','Koprivničko-križevačka','Bjelovarsko-bilogorska','Primorsko-goranska','Ličko-senjska','Virovitičko-podravska','Požeško-slavonska','Brodsko-posavska','Zadarska','Osječko-baranjska','Šibensko-kninska','Vukovarsko-srijemska','Splitsko-dalmatinska','Istarska','Dubrovačko-neretvanska','Međimurska','Grad Zagreb'];
export const MODELS=Array.from({length:100},(_,i)=>'HR'+pad(i));
// OIB: ISO 7064, MOD 11,10
export function oibOk(s){if(!/^\d{11}$/.test(s))return false;let a=10;for(let i=0;i<10;i++){a=(a+ +s[i])%10;if(a===0)a=10;a=(a*2)%11;}let c=11-a;if(c===10)c=0;return c===+s[10];}
export const refOk=s=>/^\d+(-\d+)*$/.test(s)&&s.length<=22;
export const bicOk=s=>/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(s);

/* ---- Templates (store.js): {id, name, acc, f, uses, lastUsed}; f holds all Novo plaćanje form fields except execution date, Hitno and Instant (amount is the default amount and may be empty) ---- */
export const TPL_MAX=30;
export const tplAll=()=>getTemplates();
export const tplStore=l=>setTemplates(l,TPL_MAX);
// Form fields saved in a template
export function tplFields(d){const f=Object.assign({},d);delete f.date;delete f.instant;delete f.urgent;f.extra=(d.extra||[]).map(x=>Object.assign({},x));return f;}
export const tplFind=id=>tplAll().find(t=>String(t.id)===String(id));
// "Spremi kao predložak" on Novo plaćanje; the same name replaces the existing template
export function tplSave(name,d,accId){saveTemplate({id:Date.now(),name,acc:accId,f:tplFields(d),uses:0,lastUsed:null},TPL_MAX);}
