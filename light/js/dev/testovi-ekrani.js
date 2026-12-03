/* Light Dev → Testovi, group "Ekrani": every Light route is opened and checked (one visible screen, one h1, main landmark,
   document.title, active navigation item, accessible names, scrolling areas reachable by keyboard), plus Light screen rules and
   interactions that do not change data. Texts are compared through t() and elements found by id or data attribute, so the tests
   work in both languages. */
import {GUARANTEES} from '../core/seed.js';
import {acc,isVisible,ownAccounts,state,TX,unseenRejected,visible} from '../core/store.js';
import {money} from '../core/util.js';
import {t as tr} from '../core/i18n.js';
import {A11Y_ROUTES} from './axe-provjera.js';
import {frame,go,isShown,shownView,wait} from './test-lib.js';
export const TEST_HASH='#/dev/testovi';
const T=(name,fn)=>({name,fn});
const qa=(sel,root)=>[...(root||document).querySelectorAll(sel)];
// Only the app's screens: the Dev section (#/dev/…) is not tested
export const SCREEN_ROUTES=A11Y_ROUTES.filter(([h])=>!h.startsWith('#/dev/'));
const drafts=()=>TX.filter(x=>x.st==='draft'&&x.amt<0&&isVisible(x.acc));
const badgeN=k=>{const b=document.querySelector(`#rail [data-badge="${k}"]`);return b&&!b.hidden?+(b.textContent.match(/\d+/)||[0])[0]:0;};
const key=(type,k,o={})=>document.dispatchEvent(new KeyboardEvent(type,Object.assign({key:k,bubbles:true,cancelable:true},o)));
const pressed=sel=>{const b=document.querySelector(`${sel} button[aria-pressed="true"]`);return b?b.dataset.v:null;};

function genericTests(hash){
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
      qa('*',v).filter(isShown).filter(e=>{const cs=getComputedStyle(e),sc=o=>o==='auto'||o==='scroll';return (sc(cs.overflowY)&&e.scrollHeight>e.clientHeight+1)||(sc(cs.overflowX)&&e.scrollWidth>e.clientWidth+1);})
        .forEach(e=>t.ok(e.matches(FOC)||e.querySelector(FOC),`područje se skrola, a ne može dobiti fokus: ${e.outerHTML.slice(0,90)}`));
    })
  ];
}
const SPECIFIC={
  '#/':[
    T('Kartice računa (kao advanced), transakcije ovog mjeseca i banner',async t=>{
      await go('#/');
      const n=visible().length,cards=qa('#accs .acc,#accs .hero');t.eq(cards.length,n,'kartica koliko i vidljivih računa');
      if(n===1)t.ok(document.querySelector('#accs .hero'),'jedan račun: široka kartica');
      cards.forEach(c=>{const a=c.querySelector('a.acc-sel');t.ok(a&&/#\/prometi\?racun=/.test(a.getAttribute('href')),`kartica ${c.dataset.acc}: naziv vodi na Promete`);t.ok(c.querySelector('[data-accmenu]'),`kartica ${c.dataset.acc}: izbornik ⋯`);});
      t.ok(cards.every(c=>!c.querySelector('[data-act="tx"],[data-act="stmt"]')),'Prometi i Izvodi su samo u izborniku ⋯');
      t.ok(document.querySelector('#accRecent table.l-table,#accRecent .empty'),'tablica transakcija ili prazno stanje');
      t.eq(!document.querySelector('#accBanner').hidden,drafts().length>0,'banner za nepotpisane naloge');
    }),
    T('Odabir valute na kartici s deviznim podračunima',async t=>{
      await go('#/');const b=document.querySelector('#accs .curs [data-cur]:not([data-cur="EUR"])');if(!b)return t.skip('nema kartice s deviznim podračunima');
      const id=b.dataset.curacc,c=b.dataset.cur;b.click();await frame();
      t.eq(document.querySelector(`#accs [data-curacc="${id}"][data-cur="${c}"]`).getAttribute('aria-pressed'),'true',`${c} odabran`);
      document.querySelector(`#accs [data-curacc="${id}"][data-cur="EUR"]`).click();await frame();
    }),
    T('Kartica kredita: umjesto raspoloživog dospjelo i neplaćeno',async t=>{
      await go('#/');const c=qa('#accs .acc,#accs .hero').find(el=>{const a=acc(el.dataset.acc);return a&&a.type==='Kredit'&&a.loan;});
      if(!c)return t.skip('nema vidljivog kreditnog računa');
      const a=acc(c.dataset.acc),due=a.loan.due?a.loan.due.amt:0;
      t.eq(c.querySelector('.cap').textContent.trim(),tr('acc.dueUnpaid'),'natpis');t.eq(c.querySelector('.big').textContent.trim(),money(due),'iznos');
      t.eq(c.querySelector('.big').classList.contains('neg'),due>0,'crveno samo kad postoji dug');
    }),
    T('Tema u izborniku profila: Svijetla i Tamna mijenjaju temu, izbor se vraća',async t=>{
      await go('#/');const h=document.documentElement,seg=document.querySelector('#themeSeg');if(!seg)return t.ok(false,'#themeSeg postoji');
      const was=(seg.querySelector('[aria-checked="true"]')||{}).dataset;const prev=was&&was.v||'system';
      for(const v of ['dark','light']){seg.querySelector(`[data-v="${v}"]`).click();await frame();t.eq(h.dataset.theme,v,`tema ${v}`);t.eq(seg.querySelector(`[data-v="${v}"]`).getAttribute('aria-checked'),'true',`${v} označena`);}
      seg.querySelector(`[data-v="${prev}"]`).click();await frame();
    }),
    T('Light nema Ctrl K palete',async t=>{await go('#/');key('keydown','k',{ctrlKey:true});await frame();t.ok(!document.querySelector('#overlay'),'paleta ne postoji');}),
    T('Ladica s detaljima: fokus, × i Escape vraća fokus na redak',async t=>{
      await go('#/');const r=document.querySelector('#accRecent [data-open]');if(!r)return t.skip('nema transakcija ovog mjeseca');
      r.focus();r.click();await wait(60);
      const d=document.querySelector('#drawerDlg');t.ok(d.classList.contains('open'),'ladica otvorena');
      t.ok(d.contains(document.activeElement),'fokus je u ladici');t.ok(d.querySelector(`.dlg-x[aria-label="${tr('common.close')}"]`),'gumb ×');
      key('keydown','Escape');await frame();t.ok(!d.classList.contains('open'),'Escape zatvara');t.eq(document.activeElement,r,'fokus na retku');
    })],
  '#/prometi':[
    T('Zadano 180 dana i račun u URL-u',async t=>{await go('#/prometi');t.eq(pressed('#txPer'),'180','odabrano razdoblje');t.ok(/racun=/.test(location.hash),'račun je u URL-u');}),
    T('Filter Uplate: URL i samo uplate u tablici',async t=>{
      await go('#/prometi');document.querySelector('#txDir [data-v="in"]').click();await frame();
      t.ok(/smjer=uplate/.test(location.hash),'smjer=uplate u URL-u');
      qa('#txList tbody tr').forEach(r=>{const c=r.children;t.ok(!c[3].textContent.trim()&&c[4].textContent.trim(),`red ${r.dataset.open}: samo stupac Uplata`);});
      document.querySelector('#txDir [data-v="all"]').click();await frame();t.ok(!/smjer=/.test(location.hash),'Sve uklanja smjer iz URL-a');
    }),
    T('Promjena razdoblja: tablica prati sažetak, stranica ostaje broj',async t=>{
      await go('#/prometi');
      for(const v of ['7','month','prev','180']){
        document.querySelector(`#txPer [data-v="${v}"]`).click();await frame();
        const n=+document.querySelector('#txTiles .l-tile b').textContent,rows=qa('#txList [data-open]').length;
        t.ok(!/NaN/.test(document.querySelector('#txCount').textContent),`${v}: broj stranice nije NaN`);
        t.eq(rows>0,n>0,`${v}: redaka u tablici ima ako sažetak ima stavki (${n})`);
      }
    }),
    T('Prikazane su samo proknjižene stavke (status 7)',async t=>{
      await go('#/prometi');qa('#txList [data-open]').forEach(r=>{const x=TX.find(y=>y.id===+r.dataset.open);t.ok(x&&x.st==='ok',`stavka ${r.dataset.open} je proknjižena`);});
    }),
    T('Straničenje mijenja stranicu u URL-u',async t=>{
      await go('#/prometi');const n=document.querySelector('#txPager [data-page]:not(:disabled) .ti-chevron-right');
      if(!n)return t.skip('samo jedna stranica');
      n.closest('button').click();await frame();t.ok(/str=2/.test(location.hash),'str=2 u URL-u');
      document.querySelector('#txPager [data-page="1"]:not(:disabled)').click();await frame();t.ok(!/str=/.test(location.hash),'prva stranica');
    })],
  '#/izvodi':[T('Pet pločica sažetka i filter razdoblja',async t=>{await go('#/izvodi');t.eq(qa('#stTiles > *').length,5);t.eq(pressed('#stPer'),'month','zadano Ovaj mjesec');})],
  '#/nalozi-za-potpis':[
    T('Popis sadrži sve i samo nepotpisane naloge',async t=>{
      await go('#/nalozi-za-potpis');
      const ids=qa('#sgnList [data-open]').map(r=>+r.dataset.open).sort(),want=drafts().map(x=>x.id).sort();
      t.eq(ids,want,'nalozi u tablici');t.eq(document.querySelector('#sgnAll').disabled,!want.length,'Potpiši sve onemogućen bez naloga');
    }),
    T('Zadano Svi računi; brojač u navigaciji',async t=>{await go('#/nalozi-za-potpis');t.eq(document.querySelector('#sgnAcc').value,'all');t.eq(badgeN('drafts'),drafts().length,'brojač nepotpisanih');})],
  '#/pregled-naloga':[
    T('Bez nepotpisanih naloga; kartica Neizvršeni',async t=>{
      await go('#/pregled-naloga');
      t.ok(document.querySelector('#ordTabs [data-v="open"]'),'kartica Neizvršeni');t.ok(!document.querySelector('#ordTabs [data-v="draft"]'),'nema kartice nepotpisanih');
      qa('#ordList [data-open]').forEach(r=>{const x=TX.find(y=>y.id===+r.dataset.open);t.ok(x&&x.st!=='draft',`nalog ${r.dataset.open} nije nepotpisan`);});
    }),
    T('Brojač neotvorenih odbijenih naloga: navigacija i kartica Odbijeni iste boje',async t=>{
      await go('#/pregled-naloga');t.eq(badgeN('rejected'),unseenRejected().length,'brojač u navigaciji');
      const nb=document.querySelector('#rail [data-badge="rejected"]'),tb=document.querySelector('#ordTabs [data-v="rej"] .ord-new');
      if(!tb)return t.skip('nema neotvorenih odbijenih naloga u filteru');
      t.ok(+tb.textContent.match(/\d+/)[0]<=unseenRejected().length,'kartica ne broji više od navigacije');
      if(nb&&!nb.hidden)t.eq(getComputedStyle(tb).backgroundColor,getComputedStyle(nb).backgroundColor,'ista boja pozadine');
    }),
    T('Stara poveznica ?status=nepotpisani vodi na Naloge za potpis',async t=>{await go('#/pregled-naloga?status=nepotpisani',350);t.ok(!document.querySelector('#sgnView').hidden,'prikazan je ekran Nalozi za potpis');})],
  '#/novo-placanje':[T('Iznos je polje .amtin, sažetak naloga postoji',async t=>{await go('#/novo-placanje');t.ok(document.querySelector('#np_amt.amtin'),'#np_amt.amtin');t.ok(document.querySelector('#paySumBody'),'#paySumBody');})],
  '#/predlosci':[T('Popis predložaka',async t=>{await go('#/predlosci');t.ok(document.querySelector('#tpList table,#tpList .empty'),'tablica ili prazno stanje');})],
  '#/stednja':[T('Tablica Moje štednje ili prazno stanje',async t=>{await go('#/stednja');t.ok(document.querySelector('#savMine table,#savMine .stmt-empty'),'popis štednji');})],
  '#/stednja/nova':[
    T('Nastavi bez iznosa javlja grešku uz polje',async t=>{
      await go('#/stednja/nova');document.querySelector('#snNext').click();await frame();
      t.ok(document.querySelector('#sn_amt_e').textContent.trim(),'tekst greške');t.eq(document.querySelector('#sn_amt').getAttribute('aria-invalid'),'true','aria-invalid');
    })],
  '#/krediti':[
    T('Kartica za svaki kredit i jamstvo subjekta; odabir mijenja detalje',async t=>{
      await go('#/krediti');
      const want=ownAccounts(state.subj).filter(a=>a.type==='Kredit'&&a.loan&&a.loan.total).length+GUARANTEES.filter(g=>g.owner===state.subj).length,cards=qa('#krCards [data-loan]');
      t.eq(cards.length,want,'broj kartica');if(!cards.length)return t.ok(!document.querySelector('#krNone').hidden,'poruka bez kredita');
      t.eq(qa('#krCards [aria-pressed="true"]').length,1,'jedna odabrana kartica');
      const last=cards[cards.length-1];last.click();await frame();
      const sel=document.querySelector('#krCards [aria-pressed="true"]');t.eq(sel&&sel.dataset.loan,last.dataset.loan,'odabrana je kliknuta kartica');
      cards[0].click();await frame();
    }),
    T('Rate sa statusom; bez kartice Tijek otplate i PDF plana',async t=>{
      await go('#/krediti');if(!document.querySelector('#krCards [data-loan]'))return t.skip('nema kredita');
      t.ok(!document.querySelector('#krAside .kr-strip'),'nema Tijeka otplate');
      if(document.querySelector('#krPay')){t.ok(!document.querySelector('#krPdf'),'nema gumba Cijeli otplatni plan (PDF)');t.ok(qa('#krPlan tbody tr').length>0,'rate oko današnjeg datuma');}
    })],
  '#/mjenjacnica':[T('Tečajna lista; račun i valute su izvorni selecti',async t=>{
    await go('#/mjenjacnica');t.ok(qa('#fxRates tbody tr').length>0||!document.querySelector('#fxNone').hidden,'tečajna lista ili poruka bez podračuna');
    if(document.querySelector('#fxNone').hidden)t.ok(['#fxAcc','#fxCurFrom','#fxCurTo'].every(s=>document.querySelector(s).tagName==='SELECT'),'izvorni select');
  })],
  '#/zahtjevi':[T('Forma ili poruka bez vrsta',async t=>{await go('#/zahtjevi');t.ok(qa('#reqTypeSel option').length>1||!document.querySelector('#reqNone').hidden,'vrste zahtjeva');})]
};
export function screenSuites(onlyHash){
  return SCREEN_ROUTES.filter(([h])=>!onlyHash||h===onlyHash).map(([h,l])=>({id:'scr-'+h,group:'ekrani',name:`Ekran: ${l}`,route:h,tests:genericTests(h).concat(SPECIFIC[h]||[])}));
}
