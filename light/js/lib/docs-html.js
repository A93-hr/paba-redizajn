/* Light copy of ../js/lib/docs-html.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
/* Accessible view of documents ("Pristupačni prikaz"): the same data as the PDF order confirmation and the PDF statement,
   as an HTML page with a title, language, headings, description lists and tables with captions and header scopes.
   Opens in a new tab (Blob URL) and can be printed. */
import {lang,t as tr} from '../core/i18n.js';
import {ST_PDF,entryOf,PURPOSE} from '../core/seed.js';
import {acc} from '../core/store.js';
import {addDays,nf} from '../core/util.js';
import {BANK,addrOf,balAt,bankOf,booked,ctryName,dHR,issued,ownerOf,parties,stmtNo,stmtSeq,townOf,txNo} from './docs.js';
import {fmtCcy} from '../core/tecaj.js';
const h=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const eur=n=>`${nf.format(n)} EUR`;
const kv=rows=>`<dl>${rows.map(([k,v])=>`<dt>${h(k)}</dt><dd>${v===''||v==null?`<span aria-label="${h(tr('docs.noData'))}">—</span>`:h(v)}</dd>`).join('')}</dl>`;
const page=(title,body)=>`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(title)}</title>
<style>body{font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1a1a1a;background:#fff;max-width:900px;margin:0 auto;padding:24px 16px}
h1{font-size:1.6rem;margin:0 0 4px}h2{font-size:1.2rem;margin:28px 0 8px;border-bottom:2px solid #b5121b;padding-bottom:4px}
.meta{color:#5c5c5c;margin:0 0 16px}dl{display:grid;grid-template-columns:minmax(140px,max-content) 1fr;gap:6px 16px;margin:0}dt{font-weight:600}dd{margin:0}
table{border-collapse:collapse;width:100%;margin-top:8px}caption{text-align:left;font-weight:600;margin-bottom:6px}th,td{border:1px solid #8f8a85;padding:6px 8px;text-align:left;vertical-align:top}
thead th{background:#f3f1ef}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}.acts{margin:16px 0}button{font:inherit;padding:8px 14px;border:1px solid #8f8a85;border-radius:8px;background:#fff;cursor:pointer}
button:focus-visible{outline:3px solid #2563eb;outline-offset:2px}footer{margin-top:32px;color:#5c5c5c;font-size:.9rem}
@media print{.acts{display:none}body{padding:0}}</style></head><body>
<header><p class="meta">${h(BANK.name)} · ${h(BANK.street)} ${h(BANK.no)}, ${h(BANK.zip)} ${h(BANK.town)}</p></header>
<main>${body}<div class="acts"><button type="button" onclick="window.print()">${h(tr('docs.print'))}</button></div></main>
<footer>${h(tr('docs.htmlFooter',{ts:issued()}))}</footer></body></html>`;
function openPage(title,body){
  const url=URL.createObjectURL(new Blob([page(title,body)],{type:'text/html;charset=utf-8'}));
  window.open(url,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(url),60000);
}
const partyRows=p=>[[tr('docs.ibanAccLower'),p.iban],[tr('docs.name'),p.name],[tr('docs.address'),addrOf(p)],[tr('docs.town'),townOf(p)],[tr('docs.country'),ctryName(p.ctry)]];

// Order confirmation ("Informacija o platnom nalogu")
export function openConfirmationHTML(t){
  const {payer,payee}=parties(t),bk=bankOf(payee.iban),un=entryOf(t),cv=t.conv,a=acc(t.acc);
  const amount=cv?`${fmtCcy(cv.sold,cv.from)} → ${fmtCcy(cv.bought,cv.to)}`:t.orig?t.orig.replace('+',''):eur(Math.abs(t.amt));
  const title=tr('docs.confTitleNo',{no:txNo(t)});
  const notes=[];
  if(cv){notes.push([tr('docs.sold'),fmtCcy(cv.sold,cv.from)],[tr('docs.bought'),fmtCcy(cv.bought,cv.to)]);(cv.rates||[]).forEach(r=>notes.push([tr('docs.rate'),r]));notes.push([tr('docs.eurValue'),eur(cv.eur)],[tr('docs.rateList'),cv.list||'']);}
  else if(t.fx)notes.push([tr('docs.rate'),t.fx]);
  if(t.fee!=null)notes.push([tr('docs.fee'),eur(t.fee)+(t.st==='ok'?'':tr('docs.feeOnExec'))]);
  if(t.st==='rej'&&t.why)notes.push([tr('docs.rejReason'),t.why]);
  openPage(title,`<h1>${h(title)}</h1><p class="meta">${h(tr('docs.confMeta',{st:ST_PDF[t.st],no:txNo(t),acc:a?a.name:''}))}</p>
    <h2>${h(tr('docs.payer'))}</h2>${kv(partyRows(payer).concat([[tr('docs.debtRef'),t.debtRef||'']]))}
    <h2>${h(tr('docs.payee'))}</h2>${kv(partyRows(payee).concat([['SWIFT/BIC',t.bic||bk.bic],[tr('docs.payeeBank'),t.bank||bk.name],[tr('docs.credRef'),t.ref||'']]))}
    <h2>${h(tr('docs.amountDesc'))}</h2>${kv([[tr('docs.amount'),amount],[tr('docs.payDesc'),t.desc||t.t]])}
    <h2>${h(tr('docs.extra'))}</h2>${kv([[tr('docs.purpose'),t.purpose?`${t.purpose}${PURPOSE[t.purpose]?' – '+PURPOSE[t.purpose]:''}`:''],[tr('docs.purposeCat'),t.purposeCat||''],[tr('docs.costOptFull'),t.costOpt||''],
      [t.st==='sched'?tr('docs.execDate'):tr('docs.valueDate'),dHR(t.vd||t.d)],[tr('docs.bookDate'),t.st==='ok'?dHR(t.d):''],[tr('docs.entryDate'),un?`${dHR(un.ts.slice(0,10))} ${un.ts.slice(11,16)}`:'']])}
    ${notes.length?`<h2>${h(tr('docs.coverFees'))}</h2>${kv(notes)}`:''}`);
}

// Daily or period statement for one account
export function openStatementHTML(a,f,t,seq){
  const rows=booked(a,f,t),ob=balAt(a,addDays(f,-1)),cb=balAt(a,t),O=ownerOf(a);
  const inS=rows.filter(x=>x.amt>0).reduce((s,x)=>s+x.amt,0),outS=rows.filter(x=>x.amt<0).reduce((s,x)=>s-x.amt,0);
  const no=seq?`${seq}/${t.slice(0,4)}`:(f===t?`${stmtSeq(a,f)}/${t.slice(0,4)}`:stmtNo(a,t));
  const title=`${tr('docs.stmtTitle')} ${a.name}, ${f===t?dHR(f):dHR(f)+' – '+dHR(t)}`;
  openPage(title,`<h1>${h(title)}</h1><p class="meta">${h(tr('docs.stmtMeta',{no}))}</p>
    <h2>${h(tr('docs.account'))}</h2>${kv([[tr('docs.owner'),O.name],[tr('docs.address'),`${O.street} ${O.no}, ${O.zip} ${O.city}`],[tr('docs.account'),a.name],['IBAN',a.iban],[tr('docs.bank'),`${BANK.name} · ${BANK.bic8}`]])}
    <h2>${h(tr('docs.summary'))}</h2>${kv([[tr('docs.openBal',{d:dHR(f)}),eur(ob)],[tr('docs.totalCredits'),eur(inS)],[tr('docs.totalDebits'),eur(outS)],[tr('docs.closeBal',{d:dHR(t)}),eur(cb)],[tr('docs.itemsNo'),String(rows.length)]])}
    <h2>${h(tr('docs.items'))}</h2>${rows.length?`<table><caption>${h(tr('docs.execCaption',{n:rows.length}))}</caption><thead><tr><th scope="col">${h(tr('docs.bookDate'))}</th><th scope="col">${h(tr('docs.valueDate'))}</th><th scope="col">${h(tr('docs.thDescCp'))}</th><th scope="col">${h(tr('docs.thRef'))}</th><th scope="col" class="n">${h(tr('docs.thDebit'))}</th><th scope="col" class="n">${h(tr('docs.thCredit'))}</th><th scope="col" class="n">${h(tr('docs.thBal'))}</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${dHR(x.d)}</td><td>${dHR(x.vd||x.d)}</td><td>${h(x.desc||x.t)}<br>${h(x.cp)}${x.iban?' · '+h(x.iban):''}<br>${h(tr('docs.refShort'))} ${h(txNo(x))}</td><td>${h(x.ref||'')}</td><td class="n">${x.amt<0?nf.format(-x.amt):''}</td><td class="n">${x.amt>0?nf.format(x.amt):''}</td><td class="n">${x.balAfter!=null?nf.format(x.balAfter):''}</td></tr>`).join('')}</tbody></table>`:`<p>${h(tr('docs.emptyHtml'))}</p>`}
    <p>${h(tr('docs.noteStmt'))}</p>`);
}
