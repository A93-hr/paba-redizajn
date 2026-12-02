/* Light copy of ../js/core/store.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
/* Data layer: the only place that holds and changes application state.
   - Accounts (ACCOUNTS) and transactions with orders (TX) are arrays of this module; screens may read them, only functions here change them.
   - Templates, imported order files, request types and sent requests, bank notices, settings, counters and statement delivery settings live here.
   - Everything is saved in localStorage under one key ('paba-demo') with a version field; on a version mismatch the state is regenerated (seedData).
   - Changes are announced to subscribers (subscribe); changes from another browser tab arrive through the 'storage' event.
   Initial data comes from core/seed.js (seedData). */
import {NOTICES,RATE_LIST,REQUEST_TYPES,SAVINGS_PRODUCTS,SEED_SAVINGS,channelOf,hrIban,seedData} from './seed.js';
import {TODAY,clockElapsed,nowHM,r2,setClock} from './util.js';
export const ACCOUNTS=[],TX=[];
export const acc=id=>ACCOUNTS.find(a=>a.id===id);
export const ibanRaw=a=>a.iban.replace(/\s/g,'');
// Savings and loan accounts only receive payments from own accounts; nothing is paid from them
export const depositOnly=a=>a.type==='Štedni'||a.type==='Kredit';
export const partija=a=>ibanRaw(a).slice(11);

export const STORE_KEY='paba-demo',STORE_VERSION=11;
// UI settings survive "Vrati demo podatke"
export const UI_SETTINGS=['theme','density','aside','railCollapsed','cols','detailSecs','subject','mockAccounts','mockAccountsOsoba','stmtAcc','stmtYm','devNav','devNavOpen','themeDraft'];
// Old separate localStorage keys; migrated into the store once
export const LEGACY_STR=['subject','mockAccounts','mockAccountsOsoba','theme','density','aside','railCollapsed','stmtAcc','stmtYm'];
export const LEGACY_JSON=['cols','detailSecs'];
export let S=null,storeTimer=null;
export const storeSubs=new Set();

export function storeRead(){try{return JSON.parse(localStorage.getItem(STORE_KEY)||'null');}catch(e){return null;}}
export function storeFill(accounts,tx){ACCOUNTS.length=0;ACCOUNTS.push(...accounts);TX.length=0;TX.push(...tx);ACCOUNTS.forEach(recomputeBalances);}
export function storeFresh(settings){
  const d=seedData();
  storeFill(d.accounts,d.tx);
  S={version:STORE_VERSION,accounts:ACCOUNTS,tx:TX,templates:[],imports:[],requests:[],requestTypes:seedRequestTypes(),rateList:seedRateList(),notices:seedNotices(),noticeRead:[],notifRead:[],rejSeen:[],savings:seedSavings(),settings:settings||{},counters:{reqSeq:0,painSeq:0,nextId:900000,nextNo:999600},delivery:{},elapsedMs:0};
}
// One-off migration of old keys (from before the store existed)
export function storeMigrate(){
  const ls=k=>{try{return localStorage.getItem(k);}catch(e){return null;}};
  LEGACY_STR.forEach(k=>{const v=ls(k);if(v!==null)S.settings[k]=v;});
  LEGACY_JSON.forEach(k=>{const v=ls(k);if(v!==null)try{S.settings[k]=JSON.parse(v);}catch(e){}});
  try{const t=JSON.parse(ls('payTemplates')||'null');if(Array.isArray(t))S.templates=t;}catch(e){}
  try{const d=JSON.parse(ls('stmtDelivery')||'null');if(d&&typeof d==='object')S.delivery=d;}catch(e){}
  const p=+ls('painSeq');if(p)S.counters.painSeq=p;
  try{LEGACY_STR.concat(LEGACY_JSON,['payTemplates','stmtDelivery','stmtSeen','painSeq']).forEach(k=>localStorage.removeItem(k));}catch(e){}
}
// Light guard: the advanced version shares this key. Data saved by a newer STORE_VERSION is never overwritten here; Light then works on
// a fresh copy in memory only and the shell shows a warning that Light must be updated (storeNewer)
export let storeNewer=false;
export function storeLoad(){
  const raw=storeRead();
  if(raw&&+raw.version>STORE_VERSION){storeNewer=true;storeFresh(raw.settings||{});setClock(0);return;}
  if(raw&&raw.version===STORE_VERSION&&Array.isArray(raw.accounts)&&Array.isArray(raw.tx)){
    storeFill(raw.accounts,raw.tx);
    S=Object.assign({templates:[],imports:[],requests:[],settings:{},counters:{},delivery:{},elapsedMs:0},raw,{accounts:ACCOUNTS,tx:TX});
    delete S.stmtSeen;
    S.counters=Object.assign({painSeq:0,nextId:900000,nextNo:999600},S.counters);
    // Types have no category or icon (older records do)
    S.requestTypes=Array.isArray(S.requestTypes)?S.requestTypes.map(({category,icon,...t})=>t):seedRequestTypes();
    if(!S.rateList||!Array.isArray(S.rateList.rows))S.rateList=seedRateList();
    if(!Array.isArray(S.notices))S.notices=seedNotices();
    if(!Array.isArray(S.noticeRead))S.noticeRead=[];
    if(!Array.isArray(S.notifRead))S.notifRead=[];
    if(!Array.isArray(S.rejSeen))S.rejSeen=[];
    if(!Array.isArray(S.savings))S.savings=seedSavings();
  }else{
    // New version: keep UI settings, regenerate everything else
    const keep={};if(raw&&raw.settings)UI_SETTINGS.forEach(k=>{if(raw.settings[k]!==undefined)keep[k]=raw.settings[k];});
    storeFresh(keep);
    if(!raw)storeMigrate();
    storeSaveNow();
  }
  setClock(S.elapsedMs||0);
}
export function storeSaveNow(){
  clearTimeout(storeTimer);storeTimer=null;
  if(storeNewer)return;
  S.elapsedMs=clockElapsed();
  try{localStorage.setItem(STORE_KEY,JSON.stringify(S));}catch(e){console.warn('Stanje nije spremljeno:',e);}
}
export function storeSave(){if(!storeTimer)storeTimer=setTimeout(storeSaveNow,150);}
addEventListener('pagehide',()=>{if(storeTimer)storeSaveNow();});

/* ---- Obavijesti ---- */
// fn(ev): ev.type is 'tx', 'account', 'templates', 'imports', 'requests', 'requestTypes', 'notices', 'delivery', 'executed', 'reset' or 'external' (another tab)
export function subscribe(fn){storeSubs.add(fn);return()=>storeSubs.delete(fn);}
export function emit(ev){storeSubs.forEach(fn=>{try{fn(ev);}catch(e){console.error(e);}});}
export function changed(ev,opts){storeSave();if(!(opts&&opts.silent))emit(ev);}
addEventListener('storage',e=>{
  if(e.key!==STORE_KEY||!e.newValue)return;
  const raw=storeRead();if(!raw||raw.version!==STORE_VERSION)return;
  if(storeNewer)return;
  storeFill(raw.accounts,raw.tx);
  S=Object.assign(S,raw,{accounts:ACCOUNTS,tx:TX});
  emit({type:'external'});
});

/* ---- Accounts ---- */
export const getAccounts=()=>ACCOUNTS;
export const getAccount=id=>acc(id);
export function updateAccount(id,patch,opts){const a=acc(id);if(!a)return null;Object.assign(a,patch);changed({type:'account',id},opts);return a;}
// Balance after each executed item (in the real app it comes from the core system)
export function recomputeBalances(a){let run=a.bal;TX.filter(t=>t.acc===a.id).sort((x,y)=>(y.d+y.tm).localeCompare(x.d+x.tm)||y.id-x.id).forEach(t=>{if(t.st==='ok'){t.balAfter=r2(run);run-=t.amt;}else t.balAfter=null;});}

/* ---- Transactions and orders ---- */
export const getTx=id=>TX.find(t=>t.id===id);
// f: {acc, accs:[...], st, from, to, kind}; without filters returns everything
export function queryTx(f={}){
  return TX.filter(t=>(!f.acc||t.acc===f.acc)&&(!f.accs||f.accs.includes(t.acc))&&(!f.st||(Array.isArray(f.st)?f.st.includes(t.st):t.st===f.st))
    &&(!f.from||t.d>=f.from)&&(!f.to||t.d<=f.to)&&(!f.kind||t.kind===f.kind));
}
export const nextTxId=()=>{const v=S.counters.nextId++;storeSave();return v;};
export const nextOrderNo=()=>{const v=S.counters.nextNo++;storeSave();return String(v);};
// Adds one or more transactions or orders and recomputes account balances
// Executed items get their processing channel
const stampChannel=t=>{if(t.st==='ok'&&t.channel===undefined)t.channel=channelOf(t);};
export function addOrder(...txs){
  txs.forEach(stampChannel);
  TX.push(...txs);
  [...new Set(txs.map(t=>t.acc))].forEach(id=>{const a=acc(id);if(a)recomputeBalances(a);});
  changed({type:'tx',ids:txs.map(t=>t.id)});
  return txs[0];
}
// Changes order fields; remove: names of fields to delete
export function updateTx(id,patch,opts={}){
  const t=getTx(id);if(!t)return null;
  Object.assign(t,patch);(opts.remove||[]).forEach(k=>delete t[k]);stampChannel(t);
  const a=acc(t.acc);if(a&&!opts.noBalances)recomputeBalances(a);
  changed({type:'tx',ids:[id]},opts);
  return t;
}
export function updateOrderStatus(id,st,patch){return updateTx(id,Object.assign({st},patch||{}));}
// Deletes an order (drafts only; they do not affect the balance)
export function removeTx(id){const i=TX.findIndex(t=>t.id===id);if(i<0)return;const a=acc(TX[i].acc);TX.splice(i,1);if(a)recomputeBalances(a);changed({type:'tx',ids:[id]});}
export function addAudit(id,entry,opts){const t=getTx(id);if(!t)return null;return updateTx(id,{audit:(t.audit||[]).concat(entry)},opts);}

/* ---- Postavke ---- */
export const getSetting=(k,def)=>S.settings[k]!==undefined?S.settings[k]:def;
export function setSetting(k,v){if(S.settings[k]===v)return;S.settings[k]=v;changed({type:'settings',key:k},{silent:true});}

/* ---- Templates ---- */
export const getTemplates=()=>S.templates.map(t=>JSON.parse(JSON.stringify(t)));
export function setTemplates(l,max){S.templates=JSON.parse(JSON.stringify(l.slice(0,max||l.length)));changed({type:'templates'});}
// The same name replaces an existing template's content (keeps id, position and uses); a new one goes on top
export function saveTemplate(t,max){
  const l=S.templates.slice(),i=l.findIndex(x=>x.name.toLowerCase()===t.name.toLowerCase());
  if(i>=0)l[i]=Object.assign({},t,{id:l[i].id,uses:l[i].uses||0,lastUsed:l[i].lastUsed||null});else l.unshift(t);
  setTemplates(l,max);
}
// Template by id: replaces the existing one in place or adds a new one on top
export function putTemplate(t,max){const l=S.templates.slice(),i=l.findIndex(x=>String(x.id)===String(t.id));if(i>=0)l[i]=t;else l.unshift(t);setTemplates(l,max);}
// Using a template in a payment: use count and time of last use
export function useTemplate(id){const t=S.templates.find(x=>String(x.id)===String(id));if(!t)return;t.uses=(t.uses||0)+1;t.lastUsed=`${TODAY} ${nowHM()}`;changed({type:'templates'});}
export function deleteTemplate(id){setTemplates(S.templates.filter(t=>String(t.id)!==String(id)));}

/* ---- Imported order files (pain.001): {id, file, ts, total, count, sum, txIds, discarded} ---- */
export const getImports=()=>S.imports.slice();
export function addImport(e){S.imports.unshift(e);changed({type:'imports'});return e;}

/* ---- Exchange rate list (mock bank API) and currency conversion ---- */
function seedRateList(){return JSON.parse(JSON.stringify(RATE_LIST));}
export const getRateList=()=>S.rateList;
// Books an executed conversion: EUR balance (t.amt) and foreign sub-account balances from t.conv {from, to, sold, bought}
export function bookConversion(t){
  const a=acc(t.acc),c=t.conv;if(!a||!c)return null;
  const fx=(a.fx||[]).map(([k,v])=>[k,r2(v-(k===c.from?c.sold:0)+(k===c.to?c.bought:0))]);
  Object.assign(a,{fx},t.amt?{bal:r2(a.bal+t.amt),avail:r2(a.avail+t.amt)}:{});
  emit({type:'account',id:a.id});
  return addOrder(t);
}

/* ---- Bank notices (mock API) and their read state ---- */
function seedNotices(){return JSON.parse(JSON.stringify(NOTICES));}
export const getNotices=()=>S.notices.slice().sort((a,b)=>b.date.localeCompare(a.date));
export const isNoticeRead=id=>S.noticeRead.includes(id);
export function markNoticeRead(id){if(S.noticeRead.includes(id))return;S.noticeRead.push(id);changed({type:'notices'});}
// Login popup is shown once per browser session (sessionStorage); "Vrati demo podatke" clears it
const NOTICE_SESSION='paba-notices-shown';
export const noticesShownThisSession=()=>{try{return sessionStorage.getItem(NOTICE_SESSION)==='1';}catch(e){return false;}};
export function markNoticesShown(){try{sessionStorage.setItem(NOTICE_SESSION,'1');}catch(e){}}

/* ---- Rejected orders the user has opened on Pregled naloga (ids); the rest are counted on the navigation and the Odbijeni tab ---- */
export const isRejSeen=id=>S.rejSeen.includes(id);
export function markRejSeen(ids){const add=ids.filter(id=>!S.rejSeen.includes(id));if(!add.length)return;S.rejSeen.push(...add);changed({type:'rejSeen'});}
// Rejected orders of the visible accounts not opened yet
export const unseenRejected=()=>TX.filter(t=>t.st==='rej'&&t.amt<0&&isVisible(t.acc)&&!S.rejSeen.includes(t.id));

/* ---- Activity notifications (bell): read keys; the notifications themselves are derived from transactions and requests ---- */
export const isNotifRead=key=>S.notifRead.includes(key);
export function markNotifRead(keys){const add=keys.filter(k=>!S.notifRead.includes(k));if(!add.length)return;S.notifRead.push(...add);if(S.notifRead.length>500)S.notifRead=S.notifRead.slice(-500);changed({type:'notifRead'});}

/* ---- Savings (štednja): {id, no, owner, auth, holder, product, kind, type, amount, ccy, term, open, rate, rateType, rentFreq,
   onMaturity, debitAcc, payoutAcc, acc, status, closed, signedAt, audit} ---- */
function seedSavings(){return JSON.parse(JSON.stringify(SEED_SAVINGS));}
export const getSavings=()=>S.savings.slice();
export const getSaving=id=>S.savings.find(x=>x.id===id);
// Contract number ŠT-yyyy-nnnnnn from a counter
export function nextSavingNo(){const n=(S.counters.savSeq||123)+1;S.counters.savSeq=n;storeSave();return `ŠT-${TODAY.slice(0,4)}-${String(n).padStart(6,'0')}`;}
// Books a new saving: debits the account (EUR balance or a foreign sub-account), opens the saving's own Štedni account (shown on
// Računi; a foreign-currency saving is held on its sub-account) and adds the "Oročenje" transactions on both accounts
export function bookSaving(sv,t){
  const a=acc(t.acc);
  if(a){
    if(sv.ccy==='EUR')Object.assign(a,{bal:r2(a.bal-sv.amount),avail:r2(a.avail-sv.amount)});
    else a.fx=(a.fx||[]).map(([k,v])=>[k,k===sv.ccy?r2(v-sv.amount):v]);
    emit({type:'account',id:a.id});
  }
  const sa=a&&savingAccount(sv,a.owner);
  if(sa){ACCOUNTS.push(sa);sv.acc=sa.id;}
  S.savings.unshift(sv);changed({type:'savings'});
  const out=addOrder(t);
  if(sa){
    addOrder(Object.assign({},t,{id:nextTxId(),no:undefined,cp:`${a.name} (vlastiti)`,iban:a.iban,amt:-t.amt,acc:sa.id,orig:t.orig?t.orig.replace('−','+'):undefined,audit:[]}));
    emit({type:'account',id:sa.id});
  }
  return out;
}
// Account of a saving: id S<saving id>, product name with the contract's last four digits, account number 18… (company) or 35… (person)
function savingAccount(sv,owner){
  const p=SAVINGS_PRODUCTS.find(x=>x.id===sv.product),id='S'+sv.id;
  if(acc(id))return null;
  const eur=sv.ccy==='EUR',num=(owner==='osoba'?'35':'18')+'0009'+String(sv.id).padStart(4,'0');
  return Object.assign({id,owner,name:`${p?p.name:'Štednja'} ${sv.no.slice(-4)}`,iban:hrIban('2408002',num),type:'Štedni',avail:eur?sv.amount:0,bal:eur?sv.amount:0},eur?{}:{fx:[[sv.ccy,sv.amount]]});
}

/* ---- Request types (mock bank API): {id, title, info, active, order, updated} ---- */
function seedRequestTypes(){return JSON.parse(JSON.stringify(REQUEST_TYPES));}
export const getRequestTypes=()=>S.requestTypes.map(t=>Object.assign({},t)).sort((a,b)=>a.order-b.order);
// Saves a type (new or edited) with its last-change time
export function putRequestType(t){
  const l=S.requestTypes,i=l.findIndex(x=>x.id===t.id),v=Object.assign({},t,{updated:`${TODAY} ${nowHM()}`});
  if(i>=0)l[i]=v;else l.push(v);
  changed({type:'requestTypes'});return v;
}
export function deleteRequestType(id){S.requestTypes=S.requestTypes.filter(t=>t.id!==id);changed({type:'requestTypes'});}
// New order: ids in sequence
export function orderRequestTypes(ids){ids.forEach((id,i)=>{const t=S.requestTypes.find(x=>x.id===id);if(t)t.order=i+1;});changed({type:'requestTypes'});}

/* ---- Sent requests: {id, ref, type, title, info, msg, ts, status, audit}; title and info are copies from the time of sending ---- */
export const getRequests=()=>S.requests.slice();
// Reference ZHT-yyyy-nnnnnn from a counter
export function addRequest(r){const n=(S.counters.reqSeq||0)+1;S.counters.reqSeq=n;r.ref=`ZHT-${TODAY.slice(0,4)}-${String(n).padStart(6,'0')}`;S.requests.unshift(r);changed({type:'requests'});return r;}

/* ---- Counters, statement delivery ---- */
export const getCounter=k=>S.counters[k]||0;
export function setCounter(k,v){S.counters[k]=v;changed({type:'counter',key:k},{silent:true});}
export const getDelivery=id=>S.delivery[id];
export function setDelivery(id,v){S.delivery[id]=v;changed({type:'delivery',id});}

/* ---- Reset demo data (Vrati demo podatke) ---- */
// Initial accounts, transactions and orders; templates, counters, statement delivery and notice read marks are cleared; UI settings stay
export function resetDemo(){
  const keep={};UI_SETTINGS.forEach(k=>{if(S.settings[k]!==undefined)keep[k]=S.settings[k];});
  storeFresh(keep);setClock(0);
  try{sessionStorage.removeItem(NOTICE_SESSION);}catch(e){}
  storeSaveNow();
  emit({type:'reset'});
}

storeLoad();

/* ---- View state (not data; not saved, except settings through setSetting) ---- */
// Number of shown accounts (mock setting) is remembered separately for the company and the natural person
export const ownAccounts=s=>ACCOUNTS.filter(a=>a.owner===s);
export const nKey=s=>s==='firma'?'mockAccounts':'mockAccountsOsoba';
// Savings accounts are always shown; the mock account-count setting counts only the other accounts
export const countedAccounts=s=>ownAccounts(s).filter(a=>a.type!=='Štedni');
export function loadN(s){const max=countedAccounts(s).length;return Math.min(max,Math.max(1,+(getSetting(nKey(s))||(s==='firma'?2:max))));}
export const state={subj:getSetting('subject')==='osoba'?'osoba':'firma',cur:{},acc:'A',type:'all',period:'month',from:null,to:null,q:'',sel:null,sort:null,picked:new Set()};
state.n=loadN(state.subj);
export function visible(){const n=new Set(countedAccounts(state.subj).slice(0,state.n));return ownAccounts(state.subj).filter(a=>a.type==='Štedni'||n.has(a));}
export const accN=()=>visible().length;
export const isVisible=id=>visible().some(a=>a.id===id);
// Accounts that can make payments (not blocked, not savings or loan)
export const payAccounts=()=>visible().filter(a=>!a.blocked&&!depositOnly(a));
export const totalAvail=()=>visible().filter(a=>!a.blocked).reduce((s,a)=>s+a.avail,0);
