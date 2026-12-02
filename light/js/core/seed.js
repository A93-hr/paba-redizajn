/* Light copy of ../js/core/seed.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
import {t as tr} from './i18n.js';
import {TODAY,USER,addDays,fromIso,pad,toIso} from './util.js';

// Seed accounts; working data lives in ACCOUNTS and TX, filled and changed by store.js
export const SEED_ACCOUNTS=[
{id:'A',owner:'firma',name:'Tekući 1223',iban:'HR72 2408 0021 1001 2230 1',type:'Transakcijski',avail:28996.35,bal:12251.02,limit:20000,res:3254.67,fx:[['USD',1204.10],['GBP',310],['CZK',0],['BAM',0]]},
{id:'B',owner:'firma',name:'Žiro račun',iban:'HR45 2408 0021 1000 4567 2',type:'Transakcijski',avail:11276.85,bal:11241.19,incoming:35.66},
{id:'C',owner:'firma',name:'PDV rezerva',iban:'HR40 2408 0021 5000 0421 3',type:'Namjenski',avail:6420,bal:6420},
{id:'D',owner:'firma',name:'Projekt Samobor',iban:'HR26 2408 0021 5000 0592 0',type:'Namjenski',avail:18300.40,bal:18300.40},
{id:'E',owner:'firma',name:'Escrow · nekretnina',iban:'HR75 2408 0021 7000 0633 1',type:'Namjenski',avail:0,bal:45000,blocked:true},
{id:'F',owner:'firma',name:'Oročena štednja',iban:'HR63 2408 0021 8000 0714 5',type:'Štedni',avail:25000,bal:25000},
// Accounts of the savings contracts 2 and 3 (SEED_SAVINGS): every own savings that is active or matured has its own Štedni account
{id:'S2',owner:'firma',name:'Renta štednja',iban:'HR95 2408 0021 8000 7146 2',type:'Štedni',avail:40000,bal:40000},
{id:'S3',owner:'firma',name:'Namjenska štednja',iban:'HR45 2408 0021 8000 7148 9',type:'Štedni',avail:8000,bal:8000},
// Loan: bal is the remaining debt (negative), loan.rate the monthly instalment and loan.next the date of the next one
// Loans (Kredit): bal is the remaining principal; loan holds the contract (rules in core/kredit.js)
{id:'H',owner:'firma',name:'Kredit za opremu',iban:'HR10 2408 0029 0000 7123 4',type:'Kredit',avail:0,bal:-43146.71,loan:{rate:1245.30,next:'2026-12-15',
  no:'3205-0410-7712',contract:'2024-12-10',amount:65000,irate:4.2,rateType:'promjenjiva',eks:4.48,total:60,paid:23,first:'2025-01-15',day:15,payAcc:'A',
  due:null,overpay:{amt:150,mode:'reduce'},people:[{name:'Marko Horvat',role:'Jamac platac',since:'2024-12-10',oib:'•••••••••47'}]}},
{id:'G',owner:'firma',name:'Pričuva',iban:'HR68 2408 0021 1000 0888 3',type:'Transakcijski',avail:4149.80,bal:-850.20,limit:5000},
{id:'P1',owner:'osoba',name:'Tekući račun',iban:'HR31 2408 0023 1001 2345 6',type:'Transakcijski',avail:4140.55,bal:2140.55,limit:2000,fx:[['USD',320],['CHF',0]]},
{id:'P2',owner:'osoba',name:'Žiro račun',iban:'HR57 2408 0023 2004 5678 1',type:'Transakcijski',avail:860,bal:860},
{id:'P3',owner:'osoba',name:'Štednja',iban:'HR27 2408 0023 5007 8901 2',type:'Štedni',avail:6500,bal:6500},
{id:'P4',owner:'osoba',name:'Gotovinski nenamjenski kredit',iban:'HR61 2408 0029 0320 5441 7',type:'Kredit',avail:0,bal:-10897.16,loan:{rate:222.67,next:'2026-11-30',
  no:'3205-0122-4417',contract:'2024-06-30',amount:15000,irate:6.49,rateType:'fiksna',eks:6.94,total:84,paid:27,first:'2024-07-31',day:'last',payAcc:'P1',
  due:{amt:224.65,since:'2026-10-31',nos:[28],interest:1.98},overpay:null,people:[{name:'Ana Horvat',role:'Sudužnica',since:'2024-06-30',oib:'•••••••••08'}]}}];

export const CP={'Kovač obrt':'HR12 2340 0091 1100 1234 5','Tehnomont d.o.o.':'HR47 2330 0031 1000 4321 0','Pekara Samobor j.d.o.o.':'HR19 2360 0001 1015 5544 3','Auto centar Zaprešić d.o.o.':'HR52 2484 0081 1104 2211 9','Gradnja Plus d.o.o.':'HR70 2500 0091 1013 9988 2','Hotel Kaštel d.o.o.':'HR91 2390 0011 1003 3344 5','Metalis d.o.o.':'HR35 2402 0061 1100 7766 1','Links d.o.o.':'HR83 2360 0001 1019 8765 4','Elipso d.o.o.':'HR21 2402 0061 1103 4567 8','Studio Dizajn j.d.o.o.':'HR28 2340 0091 1108 3344 6','HEP-Opskrba d.o.o.':'HR42 2340 0091 1100 0000 1','A1 Hrvatska d.o.o.':'HR57 2340 0091 1101 2222 3','Zagrebački holding d.o.o.':'HR64 2360 0001 1013 0000 4','Porezna uprava':'HR12 1001 0051 8630 0016 0','Nekretnine Zagreb d.o.o.':'HR61 2360 0001 1023 4567 8','Leasing d.d.':'HR29 2402 0061 1000 1111 2','Bauhaus Zagreb':'HR75 2500 0091 1012 3456 7','Pevex d.d.':'HR38 2340 0091 1102 3456 9','Samoborska razvojna d.o.o.':'HR90 2484 0081 1100 9876 5','Tekući 1223 (vlastiti)':'HR72 2408 0021 1001 2230 1','PDV rezerva (vlastiti)':'HR40 2408 0021 5000 0421 3','Štednja (vlastiti)':'HR27 2408 0023 5007 8901 2','Tekući račun (vlastiti)':'HR31 2408 0023 1001 2345 6'};
export const CP_CITY={'Kovač obrt':'Samobor','Tehnomont d.o.o.':'Pula','Pekara Samobor j.d.o.o.':'Samobor','Auto centar Zaprešić d.o.o.':'Zaprešić','Gradnja Plus d.o.o.':'Zagreb','Hotel Kaštel d.o.o.':'Split','Metalis d.o.o.':'Varaždin','Links d.o.o.':'Zagreb','Elipso d.o.o.':'Zagreb','Studio Dizajn j.d.o.o.':'Zagreb','HEP-Opskrba d.o.o.':'Zagreb','A1 Hrvatska d.o.o.':'Zagreb','Zagrebački holding d.o.o.':'Zagreb','Porezna uprava':'Zagreb','Nekretnine Zagreb d.o.o.':'Zagreb','Leasing d.d.':'Zagreb','Bauhaus Zagreb':'Zagreb','Pevex d.d.':'Sesvete','Samoborska razvojna d.o.o.':'Samobor'};

// Fictional natural persons as counterparties: personal accounts (account number after the VBDI starts with 31 or 32) at real
// banks from BANKS, so SWIFT/BIC and bank name resolve; IBANs get a valid check digit (hrIban)
export const PERSONS=[['Ana Perić','2340009','3112006548','Zagreb'],['Ivan Bilić','2360000','3208114720','Split'],['Lucija Grgić','2402006','3115609387','Rijeka'],
  ['Tomislav Šimić','2484008','3204471290','Osijek'],['Petra Vuković','2330003','3109925816','Zadar'],['Matej Lovrić','2390001','3226640175','Varaždin']];
PERSONS.forEach(([n,bank,acct,city])=>{CP[n]=hrIban(bank,acct);CP_CITY[n]=city;});

export const SEED_TX=[
{id:1,d:'2026-11-27',tm:'14:32',t:'Uplata kupca · račun 114-1-1',cp:'Kovač obrt',ref:'HR01 114-1-1',kind:'SEPA Inst',amt:88.17,st:'ok',acc:'A',ic:'arrow-down-left'},
{id:32,d:'2026-11-27',tm:'13:40',t:'Informatička oprema · račun 4471',cp:'Links d.o.o.',ref:'HR00 4471',kind:'Nacionalni',amt:-480,st:'pend',acc:'A',ic:'device-laptop'},
{id:2,d:'2026-11-27',tm:'13:05',t:'QA L24 vop',cp:'Test primatelj',iban:'HR45 2408 0021 1000 4567 2',ref:'HR99',kind:'SEPA Inst',amt:-1,st:'ok',acc:'A',ic:'send',vop:'Potpuno podudaranje'},
{id:3,no:'999510',d:'2026-11-27',tm:'11:53',t:'Konverzija EUR → USD',desc:'Kupoprodaja valute za pokriće EUR/1.000000 - USD/1.063786',sub:'Pokriće naloga · tečaj 1,063786',cp:'Partner banka',kind:'Konverzija',amt:-0.94,orig:'+1,00 USD',st:'ok',acc:'A',ic:'arrows-exchange',fx:'Prodajni tečaj za devize 1 EUR = 1,063786 USD'},
{id:4,d:'2026-11-27',tm:'11:48',t:'Naknada za doznaku u USD',sub:'Nalog 308',cp:'Partner banka',kind:'Naknada',amt:-10,st:'ok',acc:'A',ic:'receipt'},
{id:5,d:'2026-11-27',tm:'11:47',t:'QA L24 usd',cp:'Test primatelj USD',iban:'HR33 2340 0091 1100 5555 1',ref:'HR00 24-1',kind:'Nacionalni',amt:-0.94,orig:'1,00 USD',st:'ok',acc:'A',ic:'world',fx:'Prodajni tečaj za devize 1 EUR = 1,063786 USD'},
{id:6,d:'2026-11-27',tm:'10:20',t:'QA L26 račun C',cp:'Test primatelj',iban:'HR45 2408 0021 1000 4567 2',ref:'HR00 26-3',kind:'Nacionalni',amt:-1,st:'ok',acc:'A',ic:'send'},
{id:7,d:'2026-11-27',tm:'10:12',t:'QA L26 račun A',cp:'Test primatelj',iban:'HR45 2408 0021 1000 4567 2',ref:'HR00 26-1',kind:'Nacionalni',amt:-1,st:'ok',acc:'A',ic:'send'},
{id:30,d:'2026-11-27',tm:'09:15',t:'Materijal · račun 2026-0911',cp:'Metalis d.o.o.',ref:'HR01 2026-0911',kind:'SEPA Inst',amt:-2890,st:'draft',acc:'A',ic:'truck'},
{id:31,d:'2026-11-27',tm:'08:40',t:'A1 Hrvatska · studeni',cp:'A1 Hrvatska d.o.o.',ref:'HR01 5566778',kind:'SEPA Inst',amt:-222.37,st:'draft',acc:'A',ic:'phone'},
{id:8,d:'2026-11-26',tm:'16:40',t:'HEP Elektra · studeni',cp:'HEP-Opskrba d.o.o.',ref:'HR01 0012345678',kind:'SEPA Inst',amt:-142.3,st:'draft',acc:'A',ic:'bolt'},
{id:33,d:'2026-11-26',tm:'11:20',t:'Usluge dizajna · račun 77/2026',cp:'Studio Dizajn',iban:'HR28 2340 0091 1108 3344 6',city:'Zagreb',ref:'HR00 77-2026',kind:'SEPA Inst',amt:-650,st:'draft',acc:'A',ic:'palette'},
{id:9,d:'2026-11-26',tm:'15:10',t:'QA L26 račun A',cp:'Test primatelj',iban:'HR45 2408 0021 1000 4567 2',ref:'HR00 26-1',kind:'Nacionalni',amt:-1,st:'ok',acc:'A',ic:'send'},
{id:10,d:'2026-11-26',tm:'15:02',t:'QA L26 račun B',cp:'Test primatelj',iban:'HR45 2408 0021 1000 4567 2',ref:'HR00 26-2',kind:'SEPA Inst',amt:-1,st:'rej',acc:'A',ic:'send',why:'Ime primatelja se ne podudara s IBAN-om (VoP)',vop:'Ne podudara se'},
{id:11,d:'2026-11-26',tm:'14:58',t:'QA L26 račun B',cp:'Test primatelj',iban:'HR45 2408 0021 1000 4567 2',ref:'HR00 26-2',kind:'Nacionalni',amt:-1,st:'ok',acc:'A',ic:'send'},
{id:23,d:'2026-11-26',tm:'00:05',t:'Kamata na prekoračenje',cp:'Partner banka',kind:'Kamata',amt:-6.4,st:'ok',acc:'G',ic:'receipt',vd:'2026-11-25'},
{id:12,d:'2026-11-25',tm:'09:00',t:'Plaće · studeni',sub:'JOPPD · 3 primatelja',cp:'Zaposlenici (3)',ref:'HR69 1101-2026-11',kind:'Skupni',amt:-4820,st:'ok',acc:'A',ic:'users'},
{id:13,d:'2026-11-25',tm:'08:55',t:'PDV · listopad',cp:'Porezna uprava',ref:'HR68 1201-2026-10',kind:'Nacionalni',amt:-2310.55,st:'ok',acc:'A',ic:'building-bank'},
{id:19,d:'2026-11-24',tm:'12:00',t:'Prijenos za PDV',cp:'Tekući 1223 (vlastiti)',kind:'Interni',amt:2310.55,st:'ok',acc:'C',ic:'arrows-right-left'},
{id:20,d:'2026-11-22',tm:'10:30',t:'Građevinski materijal',cp:'Bauhaus Zagreb',ref:'HR00 R-55821',kind:'Nacionalni',amt:-640.2,st:'ok',acc:'D',ic:'tool'},
{id:14,d:'2026-11-20',tm:'09:15',t:'Najam ureda',cp:'Nekretnine Zagreb d.o.o.',ref:'HR01 2026-11',kind:'Nacionalni',amt:-1200,st:'ok',acc:'B',ic:'home'},
{id:21,d:'2026-11-19',tm:'13:40',t:'Uplata investitora · rata 3',cp:'Samoborska razvojna d.o.o.',ref:'HR00 INV-3',kind:'Nacionalni',amt:9000,st:'ok',acc:'D',ic:'arrow-down-left',vd:'2026-11-20'},
{id:24,d:'2026-11-12',tm:'18:22',t:'Gorivo',cp:'INA d.d.',kind:'Kartica',amt:-95.3,st:'ok',acc:'G',ic:'gas-station'},
{id:16,d:'2026-11-03',tm:'08:00',t:'Leasing vozila',cp:'Leasing d.d.',ref:'HR01 L-7781',kind:'Nacionalni',amt:-389.4,st:'ok',acc:'B',ic:'car'},
{id:22,d:'2026-11-01',tm:'00:10',t:'Kamata na štednju',cp:'Partner banka',kind:'Kamata',amt:12.5,st:'ok',acc:'F',ic:'percentage'},
{id:40,d:'2026-12-01',tm:'08:00',t:'Najam ureda',cp:'Nekretnine Zagreb d.o.o.',ref:'HR01 2026-12',kind:'Nacionalni',amt:-1200,st:'sched',acc:'B',ic:'home'},
{id:41,d:'2026-12-03',tm:'08:00',t:'Leasing vozila',cp:'Leasing d.d.',ref:'HR01 L-7781',kind:'Nacionalni',amt:-389.4,st:'sched',acc:'B',ic:'car'},
{id:42,d:'2026-12-05',tm:'08:00',t:'Voda i odvoz otpada',cp:'Zagrebački holding d.o.o.',ref:'HR01 4433221',kind:'Nacionalni',amt:-86.12,st:'sched',acc:'A',ic:'droplet'},
{id:43,d:'2026-12-10',tm:'08:00',t:'Doprinosi · prosinac',cp:'Porezna uprava',ref:'HR68 8001-2026-12',kind:'Nacionalni',amt:-1932.4,st:'sched',acc:'A',ic:'building-bank'},
{id:60,d:'2026-11-27',tm:'09:30',t:'HEP Elektra · studeni',cp:'HEP-Opskrba d.o.o.',ref:'HR01 0098765432',kind:'SEPA Inst',amt:-58.4,st:'draft',acc:'P1',ic:'bolt'},
{id:61,d:'2026-12-05',tm:'08:00',t:'Voda i odvoz otpada',cp:'Zagrebački holding d.o.o.',ref:'HR01 5566112',kind:'Nacionalni',amt:-38.2,st:'sched',acc:'P1',ic:'droplet'},
{id:62,d:'2026-11-25',tm:'09:02',t:'Plaća · studeni',cp:'Firma d.o.o.',iban:'HR72 2408 0021 1001 2230 1',city:'Varaždin',ref:'HR69 1101-2026-11',kind:'Nacionalni',amt:1824.6,st:'ok',acc:'P1',ic:'arrow-down-left'},
{id:70,d:'2026-11-26',tm:'10:42',t:'Honorar · ugovor o djelu 14/2026',cp:'Ivan Bilić',ref:'HR00 14-2026',kind:'Nacionalni',amt:-650,st:'ok',acc:'A',ic:'send'},
{id:71,d:'2026-11-25',tm:'16:05',t:'Povrat jamčevine',cp:'Ana Perić',kind:'SEPA Inst',amt:300,st:'ok',acc:'A',ic:'arrow-down-left'},
{id:72,d:'2026-11-27',tm:'12:18',t:'Putni nalog 33/2026',cp:'Tomislav Šimić',ref:'HR00 33-2026',kind:'SEPA Inst',amt:-184.6,st:'pend',acc:'A',ic:'send'},
{id:73,d:'2026-11-26',tm:'21:14',t:'Dug za koncert',cp:'Lucija Grgić',kind:'SEPA Inst',amt:-45,st:'ok',acc:'P1',ic:'send'},
{id:74,d:'2026-11-24',tm:'18:30',t:'Povrat za poklon',cp:'Petra Vuković',kind:'SEPA Inst',amt:25,st:'ok',acc:'P1',ic:'arrow-down-left'},
{id:75,d:'2026-11-27',tm:'10:05',t:'Instrukcije iz matematike · studeni',cp:'Matej Lovrić',kind:'SEPA Inst',amt:-80,st:'draft',acc:'P1',ic:'send'},
{id:44,d:'2026-12-15',tm:'08:00',t:'Plaće · prosinac',sub:'JOPPD · 3 primatelja',cp:'Zaposlenici (3)',ref:'HR69 1101-2026-12',kind:'Skupni',amt:-4820,st:'sched',acc:'A',ic:'users'}];

// Bank exchange rate list (mock; the store keeps a copy, as if it came from the bank's API). Rates are per 1 EUR; 0 means the bank
// does not buy or sell cash in that currency. Columns: cashBuy, buy (devize), mid (HNB), sell (devize), cashSell.
export const RATE_LIST={no:234,date:'2026-11-27',bank:'Partner banka d.d.',
  note:'Tečajna lista vrijedi za transakcije kupoprodaje deviza od pravnih osoba do iznosa EUR 5.000,00 i fizičkih osoba do iznosa EUR 500,00. Za veće iznose tečaj se dogovara sa Sektorom riznice na telefone 01/4602-202, 4602-205. Srednji tečaj jednak je srednjem tečaju HNB.',
  rows:[['AUD',1.711563,1.693918,1.6431,1.595243,1.579904],['CAD',1.625833,1.609072,1.5608,1.51534,1.500769],['CZK',26.559783,25.721053,24.435,23.271429,22.625],
    ['DKK',0,7.626224,7.4737,7.327157,0],['HUF',383.139896,377.275509,369.73,362.480393,357.227051],['JPY',182.093751,180.216496,174.81,169.718447,168.086538],
    ['NOK',0,11.015464,10.685,10.373786,0],['SEK',0,11.554639,11.208,10.881553,0],['CHF',0.950883,0.944021,0.9157,0.889029,0.883028],
    ['GBP',0.860866,0.856451,0.83504,0.814673,0.810718],['USD',1.137799,1.129588,1.0957,1.063786,1.056606],['BAM',2.01632,2.005979,1.95583,1.908127,1.898864],
    ['PLN',4.605979,4.582359,4.4678,4.358829,4.33767]].map(([ccy,cashBuy,buy,mid,sell,cashSell])=>({ccy,cashBuy,buy,mid,sell,cashSell}))};

// Extra order fields (in the real app they come from the core system)
export const FEE={inst:0.29,nat:0.2,fx:10}; // mock fee per order; internal transfers are free
export const ORDER_KINDS=['SEPA Inst','SEPA','Nacionalni','Hitni','Devizni','Skupni','Interni'];
export const isOrder=t=>t.amt<0&&ORDER_KINDS.includes(t.kind); // order entered by the user
export const PURPOSE=Object.fromEntries(['SALA','TAXS','VATX','SUPP','ELEC','PHON','WTER','RENT','INTC'].map(c=>[c,tr('nalog.purpose.'+c)]));
export const SUPPLIERS=['Metalis d.o.o.','Links d.o.o.','Elipso d.o.o.','Studio Dizajn j.d.o.o.','Studio Dizajn','Bauhaus Zagreb','Pevex d.d.'];
// Entry channel of an order (t.via): set by the flow that created it and never overwritten by later edits
export const VIA_LABEL=Object.fromEntries(['quick','adv','tpl','file','slip','transfer'].map(k=>[k,tr('data.via.'+k)]));
export function viaOf(t){
  if(t.via)return t.via;
  const e=entryOf(t);
  if(e&&e.a==='UVOZ DATOTEKE')return 'file';
  if(e&&e.a==='UNOS S UPLATNICE (PDF417)')return 'slip';
  if(t.kind==='Interni')return 'transfer';
  return t.adv?'adv':'quick';
}
// Seed channels: salaries and contributions from pain.001 files, utilities from templates, suppliers from Novo plaćanje, QA tests from quick pay
const UTIL_CP=['HEP-Opskrba d.o.o.','A1 Hrvatska d.o.o.','Zagrebački holding d.o.o.','Nekretnine Zagreb d.o.o.','Leasing d.d.'];
function seedVia(t){
  if(t.kind==='Interni')return 'transfer';
  if(/^QA /.test(t.t))return 'quick';
  if(t.kind==='Skupni'||/^(Plaće|Doprinosi)/.test(t.t))return 'file';
  if(UTIL_CP.includes(t.cp))return 'tpl';
  return 'adv';
}
// SEPA countries (mock list); nalog.js re-exports it for the payment forms
export const SEPA_CC=new Set(['HR','AT','BE','BG','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','CH','GB','MC','SM','AD','VA']);
// Processing channel (t.channel): the system through which a payment was processed, not where the order was entered.
// Set on seed items and when an order is executed (store.js: addOrder, updateTx). NKS and HSVP are historical (before the euro)
// and are not used by the 2025–2026 mock data. Card payments have no channel.
export const CHANNELS={interni:tr('data.channel.interni'),nks:'NKS',hsvp:'HSVP',euronks:'EuroNKS',target2:'Target2',swift:'SWIFT',instNat:tr('data.channel.instNat'),instX:tr('data.channel.instX')};
export const TARGET2_MIN=50000; // large-value orders in EUR go through Target2
const OWN_VBDI='2408002';
const IN_HOUSE=['Interni','Naknada','Kamata','Konverzija','Oročenje'];
export function channelOf(t){
  if(t.kind==='Kartica')return null;
  const raw=(t.iban||'').replace(/\s/g,'').toUpperCase(),cc=raw.slice(0,2)||t.ctry||'HR';
  if(IN_HOUSE.includes(t.kind)||t.cp==='Partner banka'||/vlastiti/.test(t.cp||'')||(cc==='HR'&&raw.slice(4,11)===OWN_VBDI))return 'interni';
  if(t.orig||t.kind==='Devizni'||!SEPA_CC.has(cc))return 'swift';
  if(t.kind==='Hitni'||Math.abs(t.amt)>=TARGET2_MIN)return 'target2';
  if(t.kind==='SEPA Inst'||t.exec==='Instant')return cc==='HR'?'instNat':'instX';
  return 'euronks';
}
// Stored channel, or the one the item gets on execution (older stored items without the field)
export const channelKey=t=>t.channel!==undefined?t.channel:t.st==='ok'?channelOf(t):null;
export const channelLabel=t=>{const c=channelKey(t);return c?CHANNELS[c]:'';};
export const entryOf=t=>(t.audit||[]).find(x=>x.a==='UNOS'||x.a==='UVOZ DATOTEKE'||x.a==='UNOS S UPLATNICE (PDF417)');
// Order fee by kind (mock tariff FEE); used by quick pay, Novo plaćanje, pain.001 import, payment slip and signing
export function feeForKind(kind){return kind==='SEPA Inst'?FEE.inst:kind==='Interni'?0:kind==='Devizni'||kind==='Hitni'?FEE.fx:FEE.nat;}
export function feeOf(t){if(!isOrder(t))return null;if(t.orig)return FEE.fx;return feeForKind(t.kind);}
export function purposeOf(t){
  if(!isOrder(t))return null;
  if(t.kind==='Skupni')return['SALA','SALA'];
  if(t.kind==='Interni')return['INTC','INTC'];
  if(t.cp==='Porezna uprava')return['TAXS',/^PDV/.test(t.t)?'VATX':'TAXS'];
  if(t.cp==='HEP-Opskrba d.o.o.')return['ELEC','SUPP'];
  if(t.cp==='A1 Hrvatska d.o.o.')return['PHON','SUPP'];
  if(t.cp==='Zagrebački holding d.o.o.')return['WTER','SUPP'];
  if(/^Najam/.test(t.t))return['RENT','SUPP'];
  if(SUPPLIERS.includes(t.cp))return['SUPP','SUPP'];
  return null;
}
export function tsAt(d,tm,sec){const [h,m]=tm.split(':').map(Number),x=fromIso(d);x.setHours(h,m,0,0);x.setSeconds(sec);return `${toIso(x)} ${pad(x.getHours())}:${pad(x.getMinutes())}:${pad(x.getSeconds())}`;}
// History from the item's date and time: signature a few seconds after entry, execution after signature
export function auditOf(t){
  if(!isOrder(t))return[];
  const k=t.id*37,g=5+k%13,A=(a,ts)=>({u:USER,a,ts});
  if(t.st==='draft')return[A('UNOS',tsAt(t.d,t.tm,k%50))];
  if(t.st==='sched'){const e=addDays(TODAY,-(1+t.id%6));return[A('UNOS',tsAt(e,t.tm,k%50)),A('POTPIS',tsAt(e,t.tm,k%50+g))];}
  const x=k%60;
  if(t.st==='pend')return[A('UNOS',tsAt(t.d,t.tm,x-g)),A('POTPIS',tsAt(t.d,t.tm,x))];
  const sg=x-(t.exec==='Instant'?2+k%5:60*(5+k%40));
  return[A('UNOS',tsAt(t.d,t.tm,sg-g)),A('POTPIS',tsAt(t.d,t.tm,sg)),A(t.st==='rej'?'ODBIJANJE':'IZVRŠENJE',tsAt(t.d,t.tm,x))];
}

export const ST={ok:[tr('data.st.ok'),'b-ok'],pend:[tr('data.st.pend'),'b-pend'],rej:[tr('data.st.rej'),'b-rej'],sched:[tr('data.st.sched'),'b-sched'],draft:[tr('data.st.draft'),'b-draft']};
export const ST_PDF=Object.fromEntries(['ok','pend','rej','sched','draft'].map(k=>[k,tr('data.stPdf.'+k)]));
// Display labels for stored Croatian values (t.kind, account type); unknown values are shown as they are
const KIND_KEY={'SEPA Inst':'sepaInst',SEPA:'sepa',Nacionalni:'nacionalni',Hitni:'hitni',Devizni:'devizni',Skupni:'skupni',Interni:'interni',Naknada:'naknada',Kamata:'kamata',Kartica:'kartica',Konverzija:'konverzija','Oročenje':'orocenje'};
export const kindLabel=k=>KIND_KEY[k]?tr('data.kind.'+KIND_KEY[k]):(k||'');
const ACC_TYPE_KEY={Transakcijski:'transakcijski',Namjenski:'namjenski','Štedni':'stedni',Kredit:'kredit'};
export const accTypeLabel=v=>ACC_TYPE_KEY[v]?tr('data.accType.'+ACC_TYPE_KEY[v]):(v||'');
export const OPEN_ST=['pend','draft','sched'];
// Mock employees for salary payments in the pain.001 generator; IBANs with a valid check digit
export function hrIban(bank,acct){let m=0;for(const ch of bank+acct+'172700')m=(m*10+ +ch)%97;return ('HR'+pad(98-m)+bank+acct).replace(/(.{4})/g,'$1 ').trim();}
export const EMPLOYEES=[{name:'Ivana Novak',city:'Varaždin',iban:hrIban('2340009','3201456781')},{name:'Marko Kovačević',city:'Čakovec',iban:hrIban('2360000','3105559874')},{name:'Petra Babić',city:'Varaždin',iban:hrIban('2402006','3112345670')}];
// Status codes: unsigned orders have none; in processing or scheduled (by value date) 1, booked 7, rejected or reversed 8
export const ST_CODE={pend:1,sched:1,ok:7,rej:8};
export const stCode=st=>ST_CODE[st]?` (${ST_CODE[st]})`:'';

/* ---- Initial state: copy of the seed data, generated history and extra order fields ---- */
// Called by store.js when there is no state yet, when the version changes or on "Vrati demo podatke"
export function seedData(){
  const A=JSON.parse(JSON.stringify(SEED_ACCOUNTS)),T=JSON.parse(JSON.stringify(SEED_TX));
  T.forEach(t=>{if(!t.iban&&CP[t.cp])t.iban=CP[t.cp];if(!t.city&&CP_CITY[t.cp])t.city=CP_CITY[t.cp];});

  // Transaction history generator (deterministic, January 2025 – November 2026)
  (function gen(){
    let seed=20261127;
    const R=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
    const ri=(a,b)=>a+Math.floor(R()*(b-a+1)),rf=(a,b)=>Math.round((a+R()*(b-a))*100)/100,pick=a=>a[Math.floor(R()*a.length)];
    const tm=()=>`${pad(ri(7,19))}:${pad(ri(0,59))}`;
    const CUST=['Kovač obrt','Tehnomont d.o.o.','Pekara Samobor j.d.o.o.','Auto centar Zaprešić d.o.o.','Gradnja Plus d.o.o.','Hotel Kaštel d.o.o.'];
    const SUP=[{t:'Materijal za proizvodnju',cp:'Metalis d.o.o.',a:[300,1800],ic:'truck'},{t:'Informatička oprema',cp:'Links d.o.o.',a:[150,1500],ic:'device-laptop'},{t:'Uredski materijal',cp:'Elipso d.o.o.',a:[40,300],ic:'paperclip'},{t:'Usluge dizajna',cp:'Studio Dizajn j.d.o.o.',a:[200,900],ic:'palette'}];
    let id=1000,inv=40;
    const add=(a,d,time,t,cp,amt,kind,ic,x)=>T.push(Object.assign({id:id++,d,tm:time,t,cp,iban:CP[cp],city:CP_CITY[cp],amt,st:'ok',acc:a,kind,ic},x||{}));
    const cur=TODAY.slice(0,7);
    for(let y=2025;y<=2026;y++)for(let m=1;m<=12;m++){
      const ym=`${y}-${pad(m)}`;if(ym>cur)return;
      const last=new Date(y,m,0).getDate(),day=d=>`${ym}-${pad(Math.min(d,last))}`;
      const mN=new Intl.DateTimeFormat('hr-HR',{month:'long'}).format(new Date(y,m-1,1,12));
      const pN=new Intl.DateTimeFormat('hr-HR',{month:'long'}).format(new Date(y,m-2,1,12));
      if(ym<cur){
        add('A',day(15),'09:00','Plaće · '+mN,'Zaposlenici (3)',-rf(4600,4950),'Skupni','users',{sub:'JOPPD · 3 primatelja',ref:`HR69 1101-${ym}`});
        add('A',day(15),'09:05','Doprinosi · '+mN,'Porezna uprava',-rf(1850,1990),'Nacionalni','building-bank',{ref:`HR68 8001-${ym}`});
        add('A',day(20),tm(),'HEP Elektra · '+mN,'HEP-Opskrba d.o.o.',-rf(110,190),'Nacionalni','bolt',{ref:'HR01 0012345678'});
        add('A',day(18),tm(),'A1 Hrvatska · '+mN,'A1 Hrvatska d.o.o.',-rf(190,240),'Nacionalni','phone',{ref:'HR01 5566778'});
        add('A',day(5),tm(),'Voda i odvoz otpada','Zagrebački holding d.o.o.',-rf(70,95),'Nacionalni','droplet',{ref:'HR01 4433221'});
        add('A',day(last),'23:50','Naknada za vođenje računa','Partner banka',-12.5,'Naknada','receipt');
        const p=rf(1500,2600);
        add('A',day(24),'11:55','Prijenos na PDV rezervu','PDV rezerva (vlastiti)',-p,'Interni','arrows-right-left');
        add('C',day(24),'12:00','Prijenos za PDV','Tekući 1223 (vlastiti)',p,'Interni','arrows-right-left');
        add('C',day(25),'08:55','PDV · '+pN,'Porezna uprava',-p,'Nacionalni','building-bank',{ref:`HR68 1201-${ym}`});
        add('B',day(20),'09:15','Najam ureda','Nekretnine Zagreb d.o.o.',-1200,'Nacionalni','home',{ref:`HR01 ${ym}`});
        add('B',day(3),'08:00','Leasing vozila','Leasing d.d.',-389.4,'Nacionalni','car',{ref:'HR01 L-7781'});
        add('F',day(1),'00:10','Kamata na štednju','Partner banka',rf(10,14),'Kamata','percentage');
        add('G',day(26),'00:05','Kamata na prekoračenje','Partner banka',-rf(4,9),'Kamata','receipt');
        if(m%3===1)add('D',day(19),'13:40','Uplata investitora','Samoborska razvojna d.o.o.',9000,'Nacionalni','arrow-down-left',{ref:'HR00 INV'});
        const k=(y-2025)*12+m,pn=i=>PERSONS[i%PERSONS.length][0];
        if(k%2===0)add('A',day(10),'10:15','Honorar · ugovor o djelu',pn(k),-(400+(k*37)%500),'Nacionalni','send',{ref:`HR00 ${ym}`});
        if(k%3===0)add('A',day(12),'14:20','Povrat predujma',pn(k+2),120+(k*53)%300,'SEPA Inst','arrow-down-left');
      }
      const lim=ym===cur?24:last;
      for(let i=0,n=ri(6,10);i<n;i++){inv++;const d=day(ri(1,lim));add('A',d,tm(),`Uplata kupca · račun ${inv}-1-1`,pick(CUST),rf(200,2700),R()<.5?'SEPA Inst':'Nacionalni','arrow-down-left',Object.assign({ref:`HR01 ${inv}-1-1`},R()<.1?{vd:addDays(d,1)}:{}));}
      for(let i=0,n=ri(2,5);i<n;i++){const s=pick(SUP);add('A',day(ri(1,lim)),tm(),s.t,s.cp,-rf(s.a[0],s.a[1]),'Nacionalni',s.ic,{ref:`HR00 ${ri(1000,9999)}`});}
      for(let i=0,n=ri(0,2);i<n;i++){inv++;add('B',day(ri(1,lim)),tm(),`Uplata kupca · račun ${inv}-1-1`,pick(CUST),rf(300,2500),'Nacionalni','arrow-down-left',{ref:`HR01 ${inv}-1-1`});}
      for(let i=0,n=ri(1,3);i<n;i++)add('D',day(ri(1,lim)),tm(),'Građevinski materijal',pick(['Bauhaus Zagreb','Pevex d.d.']),-rf(150,2200),'Nacionalni','tool',{ref:`HR00 R-${ri(10000,99999)}`});
      for(let i=0,n=ri(1,3);i<n;i++)add('G',day(ri(1,lim)),tm(),'Gorivo','INA d.d.',-rf(50,120),'Kartica','gas-station');
    }
  })();

  // Natural person's history (separate generator so the company's history stays unchanged)
  (function genOsoba(){
    let seed=31122026;
    const R=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
    const ri=(a,b)=>a+Math.floor(R()*(b-a+1)),rf=(a,b)=>Math.round((a+R()*(b-a))*100)/100,pick=a=>a[Math.floor(R()*a.length)];
    const tm=()=>`${pad(ri(7,20))}:${pad(ri(0,59))}`;
    let id=5000;
    const add=(a,d,time,t,cp,amt,kind,ic,x)=>T.push(Object.assign({id:id++,d,tm:time,t,cp,iban:CP[cp],city:CP_CITY[cp],amt,st:'ok',acc:a,kind,ic},x||{}));
    const firma=A.find(x=>x.id==='A').iban,cur=TODAY.slice(0,7);
    for(let y=2025;y<=2026;y++)for(let m=1;m<=12;m++){
      const ym=`${y}-${pad(m)}`;if(ym>cur)return;
      const last=new Date(y,m,0).getDate(),day=d=>`${ym}-${pad(Math.min(d,last))}`;
      const mN=new Intl.DateTimeFormat('hr-HR',{month:'long'}).format(new Date(y,m-1,1,12));
      if(ym<cur){
        add('P1',day(15),'09:02','Plaća · '+mN,'Firma d.o.o.',rf(1650,1900),'Nacionalni','arrow-down-left',{iban:firma,city:'Varaždin',ref:`HR69 1101-${ym}`});
        add('P1',day(20),tm(),'HEP Elektra · '+mN,'HEP-Opskrba d.o.o.',-rf(40,80),'Nacionalni','bolt',{ref:'HR01 0098765432'});
        add('P1',day(18),tm(),'A1 Hrvatska · '+mN,'A1 Hrvatska d.o.o.',-rf(20,35),'Nacionalni','phone',{ref:'HR01 7788990'});
        add('P1',day(5),tm(),'Voda i odvoz otpada','Zagrebački holding d.o.o.',-rf(25,45),'Nacionalni','droplet',{ref:'HR01 5566112'});
        add('P1',day(16),'08:00','Prijenos na štednju','Štednja (vlastiti)',-200,'Interni','arrows-right-left');
        add('P3',day(16),'08:00','Prijenos s tekućeg računa','Tekući račun (vlastiti)',200,'Interni','arrows-right-left');
        add('P3',day(last),'23:55','Kamata na štednju','Partner banka',rf(1,3),'Kamata','percentage');
        add('P1',day(last),'23:50','Naknada za vođenje računa','Partner banka',-2.5,'Naknada','receipt');
        if(m%4===2)add('P2',day(ri(5,25)),tm(),'Honorar · dizajn','Studio Dizajn j.d.o.o.',rf(300,800),'Nacionalni','arrow-down-left',{ref:`HR00 ${ym}`});
        const k=(y-2025)*12+m,pn=i=>PERSONS[i%PERSONS.length][0];
        if(m%2===1)add('P1',day(8),'19:10','Povrat duga',pn(k+1),-(20+(k*7)%60),'SEPA Inst','send');
        add('P1',day(22),'12:30','Uplata prijatelja',pn(k+3),15+(k*11)%50,'SEPA Inst','arrow-down-left');
      }
      const lim=ym===cur?24:last;
      for(let i=0,n=ri(5,9);i<n;i++){const s=pick(['Konzum','Lidl','Kaufland']);add('P1',day(ri(1,lim)),tm(),'Namirnice',s,-rf(12,110),'Kartica','shopping-cart');}
      for(let i=0,n=ri(1,2);i<n;i++)add('P1',day(ri(1,lim)),tm(),'Gorivo','INA d.d.',-rf(40,70),'Kartica','gas-station');
      if(R()<.5)add('P2',day(ri(1,lim)),tm(),'Ljekarna','Ljekarna Varaždin',-rf(8,40),'Kartica','first-aid-kit');
    }
  })();
  T.forEach(t=>{
    t.fee=t.fee??feeOf(t);
    t.exec=ORDER_KINDS.includes(t.kind)?(t.kind==='SEPA Inst'?'Instant':'Standardno'):null;
    t.costOpt=t.orig&&isOrder(t)?'SHA':null;
    const p=purposeOf(t);t.purpose=p?p[0]:null;t.purposeCat=p?p[1]:null;
    t.audit=auditOf(t);
    if(isOrder(t))t.via=seedVia(t);
    if(t.st==='ok')t.channel=channelOf(t);
  });
  return{accounts:A,tx:T};
}

// Savings product catalogue (mock): kinds (orocenje, renta), types, currencies (no minimum amount), terms in months,
// nominal annual rates by currency and term, interest types and (renta) payout frequencies
export const SAVINGS_PRODUCTS=[
  {id:'xxl',name:'partner.XXL štednja',kinds:['orocenje'],types:['Standardna'],ccys:['EUR'],terms:[12,24,36],
    rates:{EUR:{12:2.6,24:2.9,36:3.1}},rateTypes:['fiksna']},
  {id:'klasicna',name:'Klasična oročena štednja',kinds:['orocenje'],types:['Standardna','Namjenska'],ccys:['EUR','USD','CHF'],terms:[3,6,12,24,36],
    rates:{EUR:{3:1.2,6:1.6,12:2.1,24:2.4,36:2.6},USD:{3:1.8,6:2.1,12:2.5,24:2.7,36:2.8},CHF:{3:0.3,6:0.4,12:0.6,24:0.7,36:0.8}},rateTypes:['fiksna','promjenjiva']},
  {id:'renta',name:'Renta štednja',kinds:['renta'],types:['Standardna'],ccys:['EUR'],terms:[12,24,36],
    rates:{EUR:{12:2.3,24:2.6,36:2.8}},rateTypes:['fiksna'],rentFreqs:['mjesečno','tromjesečno','polugodišnje','godišnje']}];
export const MATURITY_OPTS=[['renew-all',tr('data.maturity.renewAll')],['renew-principal',tr('data.maturity.renewPrincipal')],['payout',tr('data.maturity.payout')]];
// Initial savings: own (firm and natural person) and one with an authorisation (another owner)
export const SEED_SAVINGS=[
  {id:1,no:'ŠT-2025-000087',owner:'firma',product:'klasicna',kind:'orocenje',type:'Standardna',amount:25000,ccy:'EUR',term:24,open:'2025-03-14',rate:2.4,rateType:'fiksna',onMaturity:'renew-all',debitAcc:'A',payoutAcc:'A',acc:'F',status:'active'},
  {id:2,no:'ŠT-2026-000101',owner:'firma',product:'renta',kind:'renta',type:'Standardna',amount:40000,ccy:'EUR',term:36,open:'2026-02-02',rate:2.8,rateType:'fiksna',rentFreq:'mjesečno',onMaturity:'payout',debitAcc:'A',payoutAcc:'B',acc:'S2',status:'active'},
  {id:3,no:'ŠT-2025-000042',owner:'firma',product:'klasicna',kind:'orocenje',type:'Namjenska',amount:8000,ccy:'EUR',term:12,open:'2025-11-10',rate:2.1,rateType:'fiksna',onMaturity:'payout',debitAcc:'A',payoutAcc:'A',acc:'S3',status:'matured'},
  {id:4,no:'ŠT-2024-000315',owner:'firma',product:'klasicna',kind:'orocenje',type:'Standardna',amount:3000,ccy:'USD',term:12,open:'2024-06-03',rate:2.5,rateType:'promjenjiva',onMaturity:'payout',debitAcc:'A',payoutAcc:'A',status:'closed',closed:'2025-06-03'},
  {id:5,no:'ŠT-2026-000098',owner:'osoba',product:'klasicna',kind:'orocenje',type:'Standardna',amount:6500,ccy:'EUR',term:12,open:'2026-04-20',rate:2.1,rateType:'fiksna',onMaturity:'renew-all',debitAcc:'P1',payoutAcc:'P1',acc:'P3',status:'active'},
  {id:6,no:'ŠT-2026-000077',owner:'firma',auth:true,holder:'Horvat Invest d.o.o.',product:'xxl',kind:'orocenje',type:'Standardna',amount:15000,ccy:'EUR',term:12,open:'2026-01-15',rate:2.6,rateType:'fiksna',onMaturity:'renew-all',status:'active'}];

// Loans the client guarantees for (read-only on Krediti; not the client's accounts): same contract fields as a.loan, principal = remaining principal
export const GUARANTEES=[
  {id:'J1',owner:'osoba',name:'Kredit za automobil',holder:'Ivana Babić',role:'Jamac platac',since:'2024-02-15',no:'3205-0347-1180',amount:24000,principal:11915.17,
    rate:452.80,irate:5.2,rateType:'fiksna',total:60,paid:32,first:'2024-03-31',day:'last',next:'2026-11-30',due:null,overpay:null,people:[]}];

// Bank notices (mock API): id, title, date, text (no HTML; blank line = paragraph, "- " = list item, shown through infoHTML)
export const NOTICES=[
  {id:'n-2026-11-redizajn',date:'2026-11-26',title:'Novi izgled internetskog bankarstva',
    text:'Poštovani, internetsko bankarstvo ima novi izgled. Sve dosadašnje funkcije su dostupne, a dodali smo:\n- Pregled naloga sa svim statusima na jednom mjestu\n- Mjenjačnicu za konverziju između računa i deviznih podračuna\n- Zahtjeve prema banci s potpisom\n\nZa pomoć se obratite svom savjetniku ili poslovnici.'},
  {id:'n-2026-11-blagdani',date:'2026-11-24',title:'Radno vrijeme za blagdane',
    text:'Nalozi zadani 24. i 31. prosinca do 12:00 izvršavaju se isti dan. Nalozi zadani nakon 12:00 i na neradne dane izvršavaju se prvi sljedeći radni dan.\n\nSEPA instant plaćanja rade bez prekida, 24 sata dnevno.'},
  {id:'n-2026-11-sigurnost',date:'2026-11-18',title:'Upozorenje na lažne poruke',
    text:'Banka nikada ne traži lozinke, PIN ni odgovore tokena putem e-maila, SMS-a ili telefona.\n\nAko primite takvu poruku:\n- ne otvarajte poveznice i privitke\n- ne upisujte podatke za prijavu\n- javite se banci'}];

// Initial request types (the store reads and changes them at runtime, as if they came from the bank's API): id, title, info, active, order, last change.
// Types are generic, so they have no category or icon. Info text: paragraphs, and lines starting with "- " as a list.
export const REQUEST_TYPES=[
  {id:'zatvaranje-depozita',title:'Zahtjev za zatvaranje depozita',active:true,order:1,updated:'2026-11-01 09:00',
    info:'Navedite:\n- broj ili naziv depozita\n- račun na koji se isplaćuju sredstva\n- željeni datum zatvaranja'},
  {id:'bon-2',title:'Zahtjev za BON-2',active:true,order:2,updated:'2026-11-01 09:00',
    info:'Navedite:\n- račun za koji je potreban BON-2\n- svrhu\n- broj primjeraka\n- način preuzimanja (e-mail ili poslovnica)'},
  {id:'isplata-gotovine',title:'Zahtjev za isplatu gotovine',active:true,order:3,updated:'2026-11-01 09:00',
    info:'Navedite:\n- iznos i željene apoene\n- poslovnicu i datum preuzimanja\n- ime osobe koja preuzima gotovinu'}];
