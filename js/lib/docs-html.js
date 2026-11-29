/* Accessible view of documents ("Pristupačni prikaz"): the same data as the PDF order confirmation and the PDF statement,
   as an HTML page with a title, language, headings, description lists and tables with captions and header scopes.
   Opens in a new tab (Blob URL) and can be printed. */
import {ST_PDF,entryOf,PURPOSE} from '../core/seed.js';
import {acc} from '../core/store.js';
import {addDays,nf} from '../core/util.js';
import {BANK,addrOf,balAt,bankOf,booked,ctryName,dHR,issued,ownerOf,parties,stmtNo,stmtSeq,townOf,txNo} from './docs.js';
import {fmtCcy} from '../core/tecaj.js';
const h=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const eur=n=>`${nf.format(n)} EUR`;
const kv=rows=>`<dl>${rows.map(([k,v])=>`<dt>${h(k)}</dt><dd>${v===''||v==null?'<span aria-label="nema podatka">—</span>':h(v)}</dd>`).join('')}</dl>`;
const page=(title,body)=>`<!doctype html><html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(title)}</title>
<style>body{font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1a1a1a;background:#fff;max-width:900px;margin:0 auto;padding:24px 16px}
h1{font-size:1.6rem;margin:0 0 4px}h2{font-size:1.2rem;margin:28px 0 8px;border-bottom:2px solid #b5121b;padding-bottom:4px}
.meta{color:#5c5c5c;margin:0 0 16px}dl{display:grid;grid-template-columns:minmax(140px,max-content) 1fr;gap:6px 16px;margin:0}dt{font-weight:600}dd{margin:0}
table{border-collapse:collapse;width:100%;margin-top:8px}caption{text-align:left;font-weight:600;margin-bottom:6px}th,td{border:1px solid #8f8a85;padding:6px 8px;text-align:left;vertical-align:top}
thead th{background:#f3f1ef}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}.acts{margin:16px 0}button{font:inherit;padding:8px 14px;border:1px solid #8f8a85;border-radius:8px;background:#fff;cursor:pointer}
button:focus-visible{outline:3px solid #2563eb;outline-offset:2px}footer{margin-top:32px;color:#5c5c5c;font-size:.9rem}
@media print{.acts{display:none}body{padding:0}}</style></head><body>
<header><p class="meta">${h(BANK.name)} · ${h(BANK.street)} ${h(BANK.no)}, ${h(BANK.zip)} ${h(BANK.town)}</p></header>
<main>${body}<div class="acts"><button type="button" onclick="window.print()">Ispiši</button></div></main>
<footer>Izrađeno ${h(issued())}. Isti podaci kao u PDF dokumentu.</footer></body></html>`;
function openPage(title,body){
  const url=URL.createObjectURL(new Blob([page(title,body)],{type:'text/html;charset=utf-8'}));
  window.open(url,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(url),60000);
}
const partyRows=p=>[['IBAN/račun',p.iban],['Naziv',p.name],['Adresa',addrOf(p)],['Grad',townOf(p)],['Država',ctryName(p.ctry)]];

// Order confirmation ("Informacija o platnom nalogu")
export function openConfirmationHTML(t){
  const {payer,payee}=parties(t),bk=bankOf(payee.iban),un=entryOf(t),cv=t.conv,a=acc(t.acc);
  const amount=cv?`${fmtCcy(cv.sold,cv.from)} → ${fmtCcy(cv.bought,cv.to)}`:t.orig?t.orig.replace('+',''):eur(Math.abs(t.amt));
  const title=`Informacija o platnom nalogu ${txNo(t)}`;
  const notes=[];
  if(cv){notes.push(['Prodano',fmtCcy(cv.sold,cv.from)],['Kupljeno',fmtCcy(cv.bought,cv.to)]);(cv.rates||[]).forEach(r=>notes.push(['Tečaj',r]));notes.push(['Protuvrijednost',eur(cv.eur)],['Tečajna lista',cv.list||'']);}
  else if(t.fx)notes.push(['Tečaj',t.fx]);
  if(t.fee!=null)notes.push(['Naknada',eur(t.fee)+(t.st==='ok'?'':' (naplaćuje se pri izvršenju)')]);
  if(t.st==='rej'&&t.why)notes.push(['Razlog odbijanja',t.why]);
  openPage(title,`<h1>${h(title)}</h1><p class="meta">Status: ${h(ST_PDF[t.st])} · Referencija ${h(txNo(t))} · Račun ${h(a?a.name:'')}</p>
    <h2>Platitelj</h2>${kv(partyRows(payer).concat([['Model i poziv na broj zaduženja',t.debtRef||'']]))}
    <h2>Primatelj</h2>${kv(partyRows(payee).concat([['SWIFT/BIC',t.bic||bk.bic],['Banka primatelja',t.bank||bk.name],['Model i poziv na broj odobrenja',t.ref||'']]))}
    <h2>Iznos i opis</h2>${kv([['Iznos',amount],['Opis plaćanja',t.desc||t.t]])}
    <h2>Dodatni podaci</h2>${kv([['Šifra namjene',t.purpose?`${t.purpose}${PURPOSE[t.purpose]?' – '+PURPOSE[t.purpose]:''}`:''],['Kategorija namjene',t.purposeCat||''],['Troškovna opcija',t.costOpt||''],
      [t.st==='sched'?'Datum izvršenja':'Datum valute',dHR(t.vd||t.d)],['Datum knjiženja',t.st==='ok'?dHR(t.d):''],['Datum unosa',un?`${dHR(un.ts.slice(0,10))} ${un.ts.slice(11,16)}`:'']])}
    ${notes.length?`<h2>Pokriće i naknade</h2>${kv(notes)}`:''}`);
}

// Daily or period statement for one account
export function openStatementHTML(a,f,t,seq){
  const rows=booked(a,f,t),ob=balAt(a,addDays(f,-1)),cb=balAt(a,t),O=ownerOf(a);
  const inS=rows.filter(x=>x.amt>0).reduce((s,x)=>s+x.amt,0),outS=rows.filter(x=>x.amt<0).reduce((s,x)=>s-x.amt,0);
  const no=seq?`${seq}/${t.slice(0,4)}`:(f===t?`${stmtSeq(a,f)}/${t.slice(0,4)}`:stmtNo(a,t));
  const title=`Izvod po računu ${a.name}, ${f===t?dHR(f):dHR(f)+' – '+dHR(t)}`;
  openPage(title,`<h1>${h(title)}</h1><p class="meta">Broj izvoda ${h(no)} · Valuta EUR</p>
    <h2>Račun</h2>${kv([['Vlasnik računa',O.name],['Adresa',`${O.street} ${O.no}, ${O.zip} ${O.city}`],['Račun',a.name],['IBAN',a.iban],['Banka',`${BANK.name} · ${BANK.bic8}`]])}
    <h2>Sažetak</h2>${kv([[`Početno stanje ${dHR(f)}`,eur(ob)],['Ukupno uplate',eur(inS)],['Ukupno isplate',eur(outS)],[`Završno stanje ${dHR(t)}`,eur(cb)],['Broj stavaka',String(rows.length)]])}
    <h2>Stavke</h2>${rows.length?`<table><caption>Izvršene transakcije (${rows.length})</caption><thead><tr><th scope="col">Datum knjiženja</th><th scope="col">Datum valute</th><th scope="col">Opis i protustrana</th><th scope="col">Poziv na broj</th><th scope="col" class="n">Isplata</th><th scope="col" class="n">Uplata</th><th scope="col" class="n">Stanje</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${dHR(x.d)}</td><td>${dHR(x.vd||x.d)}</td><td>${h(x.desc||x.t)}<br>${h(x.cp)}${x.iban?' · '+h(x.iban):''}<br>Ref. ${h(txNo(x))}</td><td>${h(x.ref||'')}</td><td class="n">${x.amt<0?nf.format(-x.amt):''}</td><td class="n">${x.amt>0?nf.format(x.amt):''}</td><td class="n">${x.balAfter!=null?nf.format(x.balAfter):''}</td></tr>`).join('')}</tbody></table>`:'<p>Nema knjiženih transakcija.</p>'}
    <p>Izvod sadrži izvršene transakcije; nalozi u obradi, u najavi, nepotpisani i odbijeni nisu uključeni.</p>`);
}
