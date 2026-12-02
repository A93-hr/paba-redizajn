/* Dev → Testovi, group "Ekrani": every route is opened in the app and checked (one visible screen, one h1, main landmark,
   document.title, active navigation item, no errors), plus screen rules and interactions that do not change data
   (filters, URL state, menus, modals, shared elements moved by the router). */
import {GUARANTEES} from '../core/seed.js';
import {acc,isVisible,ownAccounts,state,TX,unseenRejected} from '../core/store.js';
import {money} from '../core/util.js';
import {closeModal} from '../ui/common.js';
import {t as tr} from '../core/i18n.js';
import {openPay} from '../screens/brzo-placanje.js';
import {A11Y_ROUTES} from './axe-provjera.js';
import {frame,go,isShown,shownView,wait} from './test-lib.js';
export const TEST_HASH='#/dev/testovi';
const T=(name,fn)=>({name,fn});
const qa=(sel,root)=>[...(root||document).querySelectorAll(sel)];
// Only the app's screens: the Dev section (#/dev/…: documentation, style guide and theme editor, generators, admin, checks) is not tested
export const SCREEN_ROUTES=A11Y_ROUTES.filter(([h])=>!h.startsWith('#/dev/'));
const drafts=()=>TX.filter(t=>t.st==='draft'&&t.amt<0&&isVisible(t.acc));
const badgeN=key=>{const b=document.querySelector(`#rail [data-badge="${key}"]`);return b&&!b.hidden?+(b.textContent.match(/\d+/)||[0])[0]:0;};
const key=(type,k,o={})=>document.dispatchEvent(new KeyboardEvent(type,Object.assign({key:k,bubbles:true,cancelable:true},o)));
const pressed=sel=>{const b=document.querySelector(`${sel} button[aria-pressed="true"]`);return b?b.dataset.v:null;};

// Checks that hold for every screen
function genericTests(hash,label){
  return[
    T('Prikazan je jedan ekran s jednim naslovom h1 i područjem main',async t=>{
      await go(hash);
      const v=shownView();t.eq(v.length,1,'broj prikazanih ekrana');if(!v[0])return;
      const h1=qa('h1',v[0]).filter(isShown);t.eq(h1.length,1,'vidljivih h1');t.ok(h1[0]&&h1[0].textContent.trim(),'h1 ima tekst');
      t.ok(v[0].querySelector('main,[role=main]'),'ekran ima <main>');
    }),
    T('Naslov kartice preglednika i aktivna stavka navigacije',async t=>{
      await go(hash);
      t.ok(/ – Partner banka/.test(document.title),`document.title "${document.title}" završava s "– Partner banka"`);
      const h1=(shownView()[0]||document).querySelector('h1'),first=h1?h1.textContent.trim().split(/\s+/)[0]:'';
      t.ok(first&&document.title.includes(first),`naslov kartice sadrži "${first}"`);
      t.eq(qa('#rail a[aria-current="page"]').length,1,'stavki s aria-current="page"');
    }),
    T('Ikona-gumbi i polja imaju pristupačan naziv',async t=>{
      await go(hash);
      const v=shownView()[0];if(!v)return;
      qa('button,[role=button]',v).filter(isShown).forEach(b=>{if(!b.textContent.trim())t.ok(b.getAttribute('aria-label')||b.getAttribute('aria-labelledby')||b.title,`gumb bez naziva: ${b.outerHTML.slice(0,90)}`);});
      qa('input:not([type=hidden]),select,textarea',v).filter(isShown).forEach(i=>t.ok(i.labels&&i.labels.length||i.getAttribute('aria-label')||i.getAttribute('aria-labelledby'),`polje bez oznake: ${i.outerHTML.slice(0,90)}`));
    }),
    T('Područja koja se skrolaju dostupna su tipkovnicom (WCAG 2.1.1)',async t=>{
      await go(hash);
      const v=shownView()[0];if(!v)return;
      const FOC='a[href],button:not(:disabled),input:not([type=hidden]):not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])';
      // Same rule as axe scrollable-region-focusable: a scrolling box is focusable itself or contains something focusable
      qa('*',v).filter(isShown).filter(e=>{const cs=getComputedStyle(e),sc=o=>o==='auto'||o==='scroll';return (sc(cs.overflowY)&&e.scrollHeight>e.clientHeight+1)||(sc(cs.overflowX)&&e.scrollWidth>e.clientWidth+1);})
        .forEach(e=>t.ok(e.matches(FOC)||e.querySelector(FOC),`područje se skrola, a ne može dobiti fokus: ${e.outerHTML.slice(0,90)}`));
    })
  ];
}
// Screen-specific rules and interactions
const SPECIFIC={
  '#/':[
    T('Kartice računa i tablica prometa',async t=>{await go('#/');t.ok(qa('#accs .acc,#accs .hero').length>0,'barem jedna kartica računa');t.ok(document.querySelector('#list table.tbl,#list .empty'),'tablica prometa ili prazno stanje');}),
    T('Kartica kredita: umjesto raspoloživog dospjelo i neplaćeno',async t=>{
      await go('#/');const c=qa('#accs .acc,#accs .hero').find(el=>{const a=acc(el.dataset.acc);return a&&a.type==='Kredit'&&a.loan;});
      if(!c)return t.skip('nema vidljivog kreditnog računa');
      const a=acc(c.dataset.acc),due=a.loan.due?a.loan.due.amt:0;
      t.eq(c.querySelector('.cap').textContent.trim(),tr('acc.dueUnpaid'),'natpis');t.eq(c.querySelector('.big').textContent.trim(),money(due),'iznos');
      t.eq(c.querySelector('.big').classList.contains('neg'),due>0,'crveno samo kad postoji dug');
    }),
    T('Banner za nepotpisane naloge prati broj naloga',async t=>{await go('#/');t.eq(!document.querySelector('#banner').hidden,drafts().length>0,'banner vidljiv');}),
    T('Gumb "180 dana" nije na Računima',async t=>{await go('#/');t.ok(!isShown(document.querySelector('#period180')),'#period180 skriven');t.ok(document.querySelector('#promView #rangeWrap'),'razdoblje je na Računima');}),
    T('Ctrl K otvara i Escape zatvara paletu',async t=>{
      await go('#/');key('keydown','k',{ctrlKey:true});await frame();
      t.ok(document.querySelector('#overlay').classList.contains('open'),'paleta otvorena');
      key('keydown','Escape');await frame();t.ok(!document.querySelector('#overlay').classList.contains('open'),'paleta zatvorena');
    }),
    T('Modal brzog plaćanja: fokus u modalu, gumb Zatvori',async t=>{
      await go('#/');openPay();await wait(60);
      const d=document.querySelector('#payDlg');t.ok(d.classList.contains('open'),'modal otvoren');
      t.ok(d.contains(document.activeElement),'fokus je u modalu');t.ok(d.querySelector(`.dlg-x[aria-label="${tr('common.close')}"]`),'gumb × s aria-label');
      closeModal('payDlg');await frame();t.ok(!d.classList.contains('open'),'modal zatvoren');
    })],
  '#/prometi':[
    T('Zadano razdoblje 180 dana, razdoblje i panel su na Prometima',async t=>{
      await go('#/prometi');
      t.ok(isShown(document.querySelector('#period180')),'gumb 180 dana vidljiv');t.eq(pressed('#periodSeg'),'180','odabrano razdoblje');
      t.ok(document.querySelector('#trView #rangeWrap'),'#rangeWrap premješten');t.ok(document.querySelector('#trView #aside'),'#aside premješten');
      t.ok(/racun=/.test(location.hash),'račun je u URL-u');
    }),
    T('Filter Uplate: URL i samo uplate u tablici',async t=>{
      await go('#/prometi');document.querySelector('#trDir [data-v="in"]').click();await frame();
      t.ok(/smjer=uplate/.test(location.hash),'smjer=uplate u URL-u');
      qa('#trList tbody tr').forEach(r=>{const c=r.children;t.ok(!c[3].textContent.trim()&&c[4].textContent.trim(),`red ${r.dataset.trid}: samo stupac Uplata`);});
      document.querySelector('#trDir [data-v="all"]').click();await frame();t.ok(!/smjer=/.test(location.hash),'Sve uklanja smjer iz URL-a');
    }),
    T('Prikazane su samo proknjižene stavke (status 7)',async t=>{
      await go('#/prometi');
      qa('#trList [data-trid]').forEach(r=>{const x=TX.find(y=>y.id===+r.dataset.trid);t.ok(x&&x.st==='ok',`stavka ${r.dataset.trid} je proknjižena`);});
    }),
    T('Straničenje mijenja stranicu u URL-u',async t=>{
      await go('#/prometi');const n=document.querySelector('#trPager [data-trpage]:not(:disabled) .ti-chevron-right');
      if(!n)return t.skip('samo jedna stranica');
      n.closest('button').click();await frame();t.ok(/str=2/.test(location.hash),'str=2 u URL-u');
      document.querySelector('#trPager [data-trpage="1"]:not(:disabled)').click();await frame();t.ok(!/str=/.test(location.hash),'prva stranica');
    }),
    T('Izlaskom s Prometa Računi zadržavaju svoje razdoblje',async t=>{
      await go('#/');const before=pressed('#periodSeg');await go('#/prometi');await go('#/');
      t.eq(pressed('#periodSeg'),before,'razdoblje na Računima');
    })],
  '#/nalozi-za-potpis':[
    T('Popis sadrži sve i samo nepotpisane naloge',async t=>{
      await go('#/nalozi-za-potpis');
      const ids=qa('#sgnList .st-row').map(r=>+r.dataset.id).sort(),want=drafts().map(x=>x.id).sort();
      t.eq(ids,want,'nalozi u tablici');t.eq(document.querySelector('#sgnAll').disabled,!want.length,'Potpiši sve onemogućen bez naloga');
    }),
    T('Zadano Svi računi; brojač u navigaciji',async t=>{await go('#/nalozi-za-potpis');t.eq(document.querySelector('#sgnPick b').textContent,tr('common.allAccounts'));t.eq(badgeN('drafts'),drafts().length,'brojač nepotpisanih');}),
    T('Panel s detaljima je na ovom ekranu',async t=>{await go('#/nalozi-za-potpis');t.ok(document.querySelector('#sgnView #aside'),'#aside premješten');})],
  '#/pregled-naloga':[
    T('Nema nepotpisanih naloga ni kartice Nepotpisani',async t=>{
      await go('#/pregled-naloga');
      t.ok(!qa('#ordTabs button').some(b=>/Nepotpisani/.test(b.textContent)),'kartica Nepotpisani');
      qa('#ordList .st-row').forEach(r=>{const x=TX.find(y=>y.id===+r.dataset.id);t.ok(x&&x.st!=='draft',`nalog ${r.dataset.id} nije nepotpisan`);});
    }),
    T('Brojač neotvorenih odbijenih naloga: navigacija i kartica Odbijeni iste boje',async t=>{
      await go('#/pregled-naloga');t.eq(badgeN('rejected'),unseenRejected().length,'brojač u navigaciji');
      const nb=document.querySelector('#rail [data-badge="rejected"]'),tb=document.querySelector('#ordTabs [data-v="rej"] .ord-new');
      if(!tb)return t.skip('nema neotvorenih odbijenih naloga u filteru');
      t.ok(+tb.textContent.match(/\d+/)[0]<=unseenRejected().length,'kartica ne broji više od navigacije');
      if(nb&&!nb.hidden)t.eq(getComputedStyle(tb).backgroundColor,getComputedStyle(nb).backgroundColor,'ista boja pozadine');
    }),
    T('Stara poveznica ?status=nepotpisani vodi na Naloge za potpis',async t=>{await go('#/pregled-naloga?status=nepotpisani',350);t.ok(!document.querySelector('#sgnView').hidden,'prikazan je ekran Nalozi za potpis');})],
  '#/izvodi':[T('Pet pločica sažetka',async t=>{await go('#/izvodi');t.eq(qa('#stTiles > *').length,5);})],
  '#/novo-placanje':[T('Iznos je polje .amtin, sažetak naloga postoji',async t=>{await go('#/novo-placanje');t.ok(document.querySelector('#np_amt.amtin'),'#np_amt.amtin');t.ok(document.querySelector('#paySumBody'),'#paySumBody');})],
  '#/stednja':[T('Tablica Moje štednje ili prazno stanje',async t=>{await go('#/stednja');t.ok(document.querySelector('#savMine table,#savMine .stmt-empty'),'popis štednji');})],
  '#/stednja/nova':[
    T('Nastavi bez iznosa javlja grešku uz polje',async t=>{
      await go('#/stednja/nova');t.ok(qa('#sn_prod option').length>0,'proizvodi');
      document.querySelector('#snNext').click();await frame();
      t.ok(document.querySelector('#sn_amt_e').textContent.trim(),'tekst greške');t.eq(document.querySelector('#sn_amt').getAttribute('aria-invalid'),'true','aria-invalid');
      t.ok(!document.querySelector('#snForm').hidden,'ostaje na koraku Podaci');
    })],
  '#/krediti':[
    T('Kartica za svaki kredit i jamstvo subjekta; odabir mijenja detalje',async t=>{
      await go('#/krediti');
      const want=ownAccounts(state.subj).filter(a=>a.type==='Kredit'&&a.loan&&a.loan.total).length+GUARANTEES.filter(g=>g.owner===state.subj).length,cards=qa('#krCards [data-loan]');
      t.eq(cards.length,want,'broj kartica');if(!cards.length)return t.ok(!document.querySelector('#krNone').hidden,'poruka bez kredita');
      t.eq(qa('#krCards [aria-pressed="true"]').length,1,'jedna odabrana kartica');
      const last=cards[cards.length-1];last.click();await frame();
      const sel=document.querySelector('#krCards [aria-pressed="true"]');t.eq(sel&&sel.dataset.loan,last.dataset.loan,'odabrana je kliknuta kartica');
      t.ok(/kredit=/.test(location.hash)||cards.length===1,'odabir je u URL-u');
      cards[0].click();await frame();
    }),
    T('Tijek otplate: crtica po rati i opis za čitač',async t=>{
      await go('#/krediti');const s=document.querySelector('#krAside .kr-strip');if(!s)return t.skip('nema kredita');
      t.ok(qa('.kr-tick',s).length>0,'crtice');t.ok(s.getAttribute('role')==='img'&&s.getAttribute('aria-label'),'role img i aria-label');
      if(document.querySelector('#krPay')){t.ok(document.querySelector('#krPdf'),'vlastiti kredit: Cijeli otplatni plan (PDF)');t.ok(qa('#krPlan tbody tr').length>0,'rate oko današnjeg datuma sa statusom');}
    })],
  '#/mjenjacnica':[T('Tečajna lista ima valute',async t=>{await go('#/mjenjacnica');t.ok(qa('#fxRates tbody tr').length>0||!document.querySelector('#fxNone').hidden,'tečajna lista ili poruka bez podračuna');})],
  '#/zahtjevi':[T('Forma ili poruka bez vrsta',async t=>{await go('#/zahtjevi');t.ok(qa('#reqTypeSel option').length>1||!document.querySelector('#reqNone').hidden,'vrste zahtjeva');})],
  '#/predlosci':[T('Popis predložaka',async t=>{await go('#/predlosci');t.ok(document.querySelector('#tpList table,#tpList .stmt-empty,#tpList .empty'),'tablica ili prazno stanje');})]
};
export function screenSuites(onlyHash){
  return SCREEN_ROUTES.filter(([h])=>!onlyHash||h===onlyHash).map(([h,l])=>({id:'scr-'+h,group:'ekrani',name:`Ekran: ${l}`,route:h,tests:genericTests(h,l).concat(SPECIFIC[h]||[])}));
}
