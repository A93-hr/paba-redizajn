/* Light copy of ../js/core/nalog.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
/* Shared order rules for Novo plaćanje and Predlošci (and IBAN checks in quick pay and HUB-3):
   IBAN, OIB, payment reference, SWIFT/BIC, models, countries, SEPA area, purpose codes and saving templates.
   Extends COUNTRIES from lib/docs.js. */
import {CP,PURPOSE} from './seed.js';
import {getTemplates,saveTemplate} from './store.js';
import {t} from './i18n.js';
import {pad,r2} from './util.js';
import {COUNTRIES,regionName} from '../lib/docs.js';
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
// Croatian format: decimal comma, dot for thousands ("1.234,56"); without a comma, dots in groups of three are thousands ("18.022")
export function parseAmt(s){s=String(s).trim().replace(/\s/g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');const n=+s;return isFinite(n)?r2(n):NaN;}
const PAY_COUNTRIES_HR={HR:'Hrvatska',AT:'Austrija',BE:'Belgija',BG:'Bugarska',CY:'Cipar',CZ:'Češka',DK:'Danska',EE:'Estonija',FI:'Finska',FR:'Francuska',DE:'Njemačka',GR:'Grčka',HU:'Mađarska',IE:'Irska',IT:'Italija',LV:'Latvija',LT:'Litva',LU:'Luksemburg',MT:'Malta',NL:'Nizozemska',PL:'Poljska',PT:'Portugal',RO:'Rumunjska',SK:'Slovačka',SI:'Slovenija',ES:'Španjolska',SE:'Švedska',IS:'Island',LI:'Lihtenštajn',NO:'Norveška',CH:'Švicarska',GB:'Ujedinjeno Kraljevstvo',MC:'Monako',SM:'San Marino',AD:'Andora',VA:'Vatikan',BA:'Bosna i Hercegovina',RS:'Srbija',ME:'Crna Gora',MK:'Sjeverna Makedonija',AL:'Albanija',TR:'Turska',US:'Sjedinjene Američke Države',CA:'Kanada',CN:'Kina'};
// Country names in the UI language (Intl for languages other than Croatian)
export const PAY_COUNTRIES=Object.fromEntries(Object.entries(PAY_COUNTRIES_HR).map(([c,n])=>[c,regionName(c,n)]));
// Mock list of SEPA countries (decides the payment type)
export {SEPA_CC} from './seed.js';
Object.assign(COUNTRIES,PAY_COUNTRIES);
// ISO 20022 purpose codes (ExternalPurpose) and category purpose codes (ExternalCategoryPurpose) with Croatian labels; no FCOL, INTE or FCIN in categories
export const PURPOSE_CODES=Object.fromEntries(['COST','SALA','SUPP','TAXS','VATX','RENT','GDSV','GDDS','SCVE','PENS','ELEC','PHON','WTER','GASB','INSU','LOAN','INTC','BONU','CHAR','GOVT','SSBE','DIVI','OTHR'].map(c=>[c,t('nalog.purpose.'+c)]));
export const CATEGORY_CODES=Object.fromEntries(['SALA','SUPP','TAXS','VATX','PENS','INTC','TRAD','CASH','DIVI','GOVT','LOAN','SSBE','TREA','BONU','OTHR'].map(c=>[c,t('nalog.category.'+c)]));
Object.assign(PURPOSE,PURPOSE_CODES,CATEGORY_CODES);
// 20 counties and the City of Zagreb (extra order data for a Croatian address)
export const HR_COUNTIES=['Zagrebačka','Krapinsko-zagorska','Sisačko-moslavačka','Karlovačka','Varaždinska','Koprivničko-križevačka','Bjelovarsko-bilogorska','Primorsko-goranska','Ličko-senjska','Virovitičko-podravska','Požeško-slavonska','Brodsko-posavska','Zadarska','Osječko-baranjska','Šibensko-kninska','Vukovarsko-srijemska','Splitsko-dalmatinska','Istarska','Dubrovačko-neretvanska','Međimurska','Grad Zagreb'];
// VoP results and extra data types are stored in orders and templates in Croatian (data values); these give the label shown
const VOP_KEY={'Potpuno podudaranje':'match','Djelomično podudaranje':'close','Ne podudara se':'noMatch','Provjera nije dostupna':'unavailable'};
export const vopLabel=tag=>VOP_KEY[tag]?t('nalog.vopTag.'+VOP_KEY[tag]):(tag||'');
export const XKEY={'Kućni broj platitelja':'payerNo','Poštanski broj platitelja':'payerZip','Županija platitelja':'payerCounty','Poštanski broj primatelja':'payeeZip','Županija primatelja':'payeeCounty','OIB primatelja':'payeeOib'};
export const xLabel=type=>XKEY[type]?t('nalog.extra.'+XKEY[type]):(type||'');
export const MODELS=Array.from({length:100},(_,i)=>'HR'+pad(i));
// OIB: ISO 7064, MOD 11,10
export function oibOk(s){if(!/^\d{11}$/.test(s))return false;let a=10;for(let i=0;i<10;i++){a=(a+ +s[i])%10;if(a===0)a=10;a=(a*2)%11;}let c=11-a;if(c===10)c=0;return c===+s[10];}
export const refOk=s=>/^\d+(-\d+)*$/.test(s)&&s.length<=22;
export const bicOk=s=>/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(s);

/* ---- Templates (store.js): {id, name, acc, f, uses, lastUsed}; f holds all Novo plaćanje form fields except execution date, Hitno and Instant (amount is the default amount and may be empty) ---- */
export const TPL_MAX=30;
export const tplAll=()=>getTemplates();
// Form fields saved in a template
export function tplFields(d){const f=Object.assign({},d);delete f.date;delete f.instant;f.extra=(d.extra||[]).map(x=>Object.assign({},x));return f;}
export const tplFind=id=>tplAll().find(t=>String(t.id)===String(id));
// "Spremi kao predložak" on Novo plaćanje; the same name replaces the existing template
export function tplSave(name,d,accId){saveTemplate({id:Date.now(),name,acc:accId,f:tplFields(d),uses:0,lastUsed:null},TPL_MAX);}
