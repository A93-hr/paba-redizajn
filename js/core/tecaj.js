/* Bank exchange rate list and conversion rules (rates are per 1 EUR, data in store getRateList).
   Accounts use only the devize rates, never cash (efektiva):
   - client buys foreign currency (pays EUR): bank's selling rate, EUR = amount / sell;
   - client sells foreign currency (gets EUR): bank's buying rate, EUR = amount / buy;
   - foreign to foreign goes through EUR (source at buy, target at sell).
   Rounding favours the client: amounts the client pays are rounded down, amounts the client receives are rounded up.
   The same rules cover foreign-currency payment orders (payEur, rateTxt). */
import {getRateList,state} from './store.js';
export const ISO_NUM={EUR:'978',USD:'840',GBP:'826',CHF:'756',CZK:'203',BAM:'977',AUD:'036',CAD:'124',DKK:'208',HUF:'348',JPY:'392',NOK:'578',SEK:'752',PLN:'985'};
export const CCY_NAMES={EUR:'Euro',USD:'Američki dolar',GBP:'Britanska funta',CHF:'Švicarski franak',CZK:'Češka kruna',BAM:'Konvertibilna marka',AUD:'Australski dolar',CAD:'Kanadski dolar',DKK:'Danska kruna',HUF:'Mađarska forinta',JPY:'Japanski jen',NOK:'Norveška kruna',SEK:'Švedska kruna',PLN:'Poljski zlot'};
export const ccyName=c=>CCY_NAMES[c]||c;
// Currencies traded without minor units
const DEC={JPY:0,HUF:0};
export const decOf=c=>DEC[c]??2;
const nfs={};
const nfFor=d=>nfs[d]||(nfs[d]=new Intl.NumberFormat('hr-HR',{minimumFractionDigits:d,maximumFractionDigits:d}));
export const fmtCcy=(n,c)=>`${nfFor(decOf(c)).format(n)} ${c}`;
export const fmtRate=r=>r.toFixed(6).replace('.',',');
export const rateRow=c=>getRateList().rows.find(r=>r.ccy===c);
// k: buy, sell, mid, cashBuy, cashSell
export const rateOf=(c,k)=>c==='EUR'?1:(rateRow(c)||{})[k]||0;
export const hasRate=c=>c==='EUR'||rateOf(c,'sell')>0;
export const listLabel=()=>{const l=getRateList();return `Tečajna lista br. ${l.no} od ${l.date.split('-').reverse().join('.')}.`;};
// Limit for conversions at list rates, by subject in the header
export const fxLimit=()=>state.subj==='osoba'?500:5000;
export const fxLimitWho=()=>state.subj==='osoba'?'fizičke osobe':'pravne osobe';

const EPS=1e-7;
const roundDown=(n,c)=>{const f=10**decOf(c);return Math.floor(n*f+EPS)/f;};
const roundUp=(n,c)=>{const f=10**decOf(c);return Math.ceil(n*f-EPS)/f;};
export const roundAmt=(n,c)=>{const f=10**decOf(c);return Math.round(n*f)/f;};

/* Quote for converting `from` into `to`. side 'from': amt is the sold amount; side 'to': amt is the bought amount.
   Returns {from, to, sold, bought, rateFrom, rateTo, eur} where eur is the EUR equivalent (for the limit). */
export function fxQuote(from,to,amt,side){
  const rateFrom=from==='EUR'?1:rateOf(from,'buy'),rateTo=to==='EUR'?1:rateOf(to,'sell');
  if(!(amt>0)||!rateFrom||!rateTo||from===to)return null;
  let sold,bought,eur;
  if(side==='to'){
    bought=roundAmt(amt,to);eur=to==='EUR'?bought:bought/rateTo;
    sold=from==='EUR'?roundDown(eur,'EUR'):roundDown(eur*rateFrom,from);
  }else{
    sold=roundAmt(amt,from);eur=from==='EUR'?sold:sold/rateFrom;
    bought=to==='EUR'?roundUp(eur,'EUR'):roundUp(eur*rateTo,to);
  }
  eur=from==='EUR'?sold:to==='EUR'?bought:Math.round(eur*100)/100;
  return{from,to,sold,bought,rateFrom,rateTo,eur};
}
// Rate lines shown with a quote (cross conversions show both rates)
export function quoteRates(q){
  const l=[];
  if(q.from!=='EUR')l.push(`Kupovni tečaj za devize 1 EUR = ${fmtRate(q.rateFrom)} ${q.from}`);
  if(q.to!=='EUR')l.push(`Prodajni tečaj za devize 1 EUR = ${fmtRate(q.rateTo)} ${q.to}`);
  return l;
}
/* Booking description "Kupoprodaja valute {ISO}/{rate} - {ISO}/{rate}". With EUR on one side the foreign currency comes first
   (as in the bank's statements, e.g. 840/1.063786 - 978/1.000000); foreign to foreign is source first. */
export function convDesc(q){
  const p=(c,r)=>`${ISO_NUM[c]||c}/${r.toFixed(6)}`;
  const src=p(q.from,q.rateFrom),dst=p(q.to,q.rateTo);
  return `Kupoprodaja valute ${q.from==='EUR'?dst+' - '+src:src+' - '+dst}`;
}

/* ---- Cover for foreign-currency payment orders: the client buys the currency at the selling rate ---- */
export const payEur=(amt,cur)=>cur==='EUR'?amt:rateOf(cur,'sell')?roundDown(amt/rateOf(cur,'sell'),'EUR'):0;
export const rateTxt=cur=>`Prodajni tečaj za devize 1 EUR = ${fmtRate(rateOf(cur,'sell'))} ${cur}`;
// Currencies accepted by the pain.001 parser (map currency → selling rate)
export const payRates=()=>Object.fromEntries([['EUR',1]].concat(getRateList().rows.filter(r=>r.sell).map(r=>[r.ccy,r.sell])));
