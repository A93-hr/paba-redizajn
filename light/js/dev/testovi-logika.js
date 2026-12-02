/* Light copy of ../js/dev/testovi-logika.js: the same rules (shared core modules); navigation ids of the Light shell. */
/* Dev → Testovi, group "Logika": unit tests of the rules in js/core and js/lib (no screen, no store changes).
   Expected values follow the conventions in CLAUDE.md (amounts, IBAN, OIB, fees, status codes, processing channels,
   savings, exchange rounding, HUB-3 and pain.001). */
import {bicOk,fmtIban,ibanOk,oibOk,parseAmt,refOk} from '../core/nalog.js';
import {CHANNELS,FEE,SAVINGS_PRODUCTS,ST_CODE,TARGET2_MIN,channelOf,feeForKind,hrIban} from '../core/seed.js';
import {acc,getSavings,payAccounts,state,visible} from '../core/store.js';
import {applyLoanPayment,loanDueDate,loanNextNo,loanPayAmt,loanSchedule} from '../core/kredit.js';
import {addMonths,eksOf,interestTo,rateFor,rentPayout} from '../core/stednja.js';
import {fxQuote,payEur,payRates,rateOf} from '../core/tecaj.js';
import {isLegalIban} from '../core/jrr.js';
import {TODAY,addDays,fetchFresh,money,plural} from '../core/util.js';
import {HUB3_FIELDS,hub3Cents,hub3Check,hub3Eur,hub3Parse,rfOk} from '../lib/hub3.js';
import {painGen,painParse} from '../lib/pain.js';
import {COLOR_TOKENS,THEME_SCHEMA,checkContrast,contrastRatio,cssTokens,cssWithTokens,draftCss,draftPrompt,fixContrast,mergeTheme,relatedFor,shadesFor,normColor,themeJson,themePrompt,validateTheme} from '../core/tema.js';
import {baseTheme} from '../ui/tema-nacrt.js';
import {NAV_ICONS,navDiff,navFrom,navMove,navSet,validateNav} from '../core/tema-nav.js';
import {SHELL_NAV} from '../ui/shell.js';
import {LANGS,t,tp} from '../core/i18n.js';
const T=(name,fn)=>({name,fn});
const S=(id,name,tests)=>({id:'log-'+id,group:'logika',name,tests});
const hub3Text=o=>['HRVHUB30','EUR',hub3Cents(o.amt),'MARKO HORVAT','ILICA 1','10000 ZAGREB','FIRMA D.O.O.','UL. HRV. BRANITELJA 1','42000 VARAŽDIN',o.iban,'HR01','1234-56','COST',o.desc||'Plaćanje računa'].join('\n');

export const LOGIC_SUITES=[
  S('iznos','Iznosi (parseAmt, money)',[
    T('Hrvatski zapis s tisućama i zarezom',t=>{t.eq(parseAmt('1.234,56'),1234.56);t.eq(parseAmt('12,5'),12.5);t.eq(parseAmt('0,01'),0.01);}),
    T('Točke u skupinama od tri bez zareza su tisuće',t=>{t.eq(parseAmt('18.022'),18022);t.eq(parseAmt('1.000.000'),1000000);}),
    T('Razmaci se zanemaruju',t=>t.eq(parseAmt(' 1 234,00 '),1234)),
    T('Neispravan unos nije broj',t=>t.ok(!isFinite(parseAmt('abc')),'parseAmt("abc") mora biti NaN')),
    T('money: EUR, nikad €; minus je znak −',t=>{t.eq(money(1234.5),'1.234,50 EUR');t.eq(money(-5),'−5,00 EUR');t.ok(!money(1).includes('€'),'bez znaka €');}),
    T('plural (1, 2–4, 5+, 11–14)',t=>{const p=n=>plural(n,'a','b','c');t.eq([1,2,4,5,11,12,14,21,22,25,101].map(p),['a','b','b','c','c','c','c','a','b','c','a']);})]),
  S('iban','IBAN, OIB, poziv na broj, BIC',[
    T('Ispravan i neispravan IBAN (mod 97)',t=>{t.ok(ibanOk('HR1210010051863000160'),'HR1210010051863000160 je ispravan');t.ok(!ibanOk('HR1210010051863000161'),'promijenjena znamenka nije ispravna');}),
    T('fmtIban grupira po četiri znaka',t=>t.eq(fmtIban('hr1210010051863000160'),'HR12 1001 0051 8630 0016 0')),
    T('hrIban daje ispravan kontrolni broj',t=>{const i=hrIban('2340009','3201456781');t.ok(ibanOk(i.replace(/\s/g,'')),`${i} mora biti ispravan`);}),
    T('Svi vlastiti računi imaju ispravan IBAN',t=>visible().forEach(a=>t.ok(ibanOk(a.iban.replace(/\s/g,'')),`${a.name}: ${a.iban}`))),
    T('OIB (ISO 7064 MOD 11,10)',t=>{t.ok(oibOk('71221608291'),'71221608291 je ispravan');t.ok(!oibOk('71221608292'),'krivi kontrolni broj');t.ok(!oibOk('1234'),'premalo znamenki');}),
    T('Poziv na broj: znamenke u grupama s crticom, najviše 22 znaka',t=>{t.ok(refOk('1234-56'));t.ok(!refOk('12a'),'slova nisu dopuštena');t.ok(!refOk('1'.repeat(23)),'23 znaka je previše');}),
    T('SWIFT/BIC 8 ili 11 znakova',t=>{t.ok(bicOk('PAZGHR2X'));t.ok(bicOk('PAZGHR2XXXX'));t.ok(!bicOk('PAZG'));}),
    T('RF referenca (ISO 11649)',t=>{t.ok(rfOk('RF18539007547034'),'RF18539007547034 je ispravan');t.ok(!rfOk('RF19539007547034'),'krivi kontrolni broj');}),
    T('Registar računa: samo poslovni računi (11–20 nakon VBDI-ja)',t=>{t.ok(isLegalIban('HR7224080021100122301'),'poslovni račun');t.ok(!isLegalIban('HR3124080023100123456'),'osobni račun (31) nije u registru');})]),
  S('naknade','Naknade i statusi',[
    T('Tarifa po vrsti naloga',t=>{t.eq(feeForKind('SEPA Inst'),0.29);t.eq(feeForKind('Nacionalni'),0.2);t.eq(feeForKind('SEPA'),0.2);t.eq(feeForKind('Devizni'),10);t.eq(feeForKind('Interni'),0);t.eq(FEE.inst,0.29);}),
    T('Statusni kodovi: nepotpisan bez koda, 1 u obradi ili najavi, 7 proknjiženo, 8 odbijeno',t=>t.eq(ST_CODE,{pend:1,sched:1,ok:7,rej:8}))]),
  S('kanal','Kanal obrade (channelOf)',[
    // Keys, not labels: the labels follow the UI language
    T('Popis i redoslijed kanala',t=>t.eq(Object.keys(CHANNELS),['interni','nks','hsvp','euronks','target2','swift','instNat','instX'])),
    T('Interni: Partner banka, vlastiti računi, naknade, kamate, konverzije, oročenja',t=>{
      t.eq(channelOf({kind:'Nacionalni',amt:-10,iban:'HR72 2408 0021 1001 2230 1',cp:'X'}),'interni','VBDI 2408002');
      ['Interni','Naknada','Kamata','Konverzija','Oročenje'].forEach(k=>t.eq(channelOf({kind:k,amt:-1,cp:'Partner banka'}),'interni',k));
    }),
    T('EuroNKS: nacionalni EUR nalog prema drugoj HR banci',t=>t.eq(channelOf({kind:'Nacionalni',amt:-100,iban:'HR12 2340 0091 1100 1234 5',cp:'X'}),'euronks')),
    T('Target2: Hitni i veliki iznosi',t=>{t.eq(channelOf({kind:'Hitni',amt:-100,iban:'HR12 2340 0091 1100 1234 5',cp:'X'}),'target2','Hitni');t.eq(channelOf({kind:'Nacionalni',amt:-TARGET2_MIN,iban:'HR12 2340 0091 1100 1234 5',cp:'X'}),'target2','iznos od praga');}),
    T('Instant nacionalni i prekogranični',t=>{t.eq(channelOf({kind:'SEPA Inst',amt:-10,iban:'HR12 2340 0091 1100 1234 5',cp:'X'}),'instNat');t.eq(channelOf({kind:'SEPA Inst',amt:-10,iban:'DE89 3704 0044 0532 0130 00',cp:'X'}),'instX');}),
    T('SWIFT: strana valuta ili izvan SEPA',t=>{t.eq(channelOf({kind:'Devizni',amt:-10,iban:'DE89 3704 0044 0532 0130 00',cp:'X'}),'swift');t.eq(channelOf({kind:'Nacionalni',amt:-10,orig:'1,00 USD',iban:'HR12 2340 0091 1100 1234 5',cp:'X'}),'swift','orig');t.eq(channelOf({kind:'SEPA',amt:-10,iban:'RS35 2600 0560 1001 6113 79',cp:'X'}),'swift','Srbija nije SEPA');}),
    T('Kartične transakcije nemaju kanal',t=>t.eq(channelOf({kind:'Kartica',amt:-10,cp:'Konzum'}),null))]),
  S('krediti','Krediti',[
    T('Datumi rata: 15. u mjesecu i zadnji dan u mjesecu',t=>{t.eq(loanDueDate({first:'2025-01-15',day:15},24),'2026-12-15');t.eq(loanDueDate({first:'2024-07-31',day:'last'},8),'2025-02-28');}),
    T('Uplata najprije podmiruje dospjeli dug, ostatak ide u preplatu',t=>{
      const l={rate:200,irate:6,total:12,paid:3,first:'2026-01-31',day:'last',due:{amt:205,since:'2026-04-30',nos:[4]},overpay:null};
      t.eq(loanNextNo(l),5,'iduća rata nakon one koja kasni');t.eq(loanPayAmt(l),205,'Uplata nudi dospjeli dug');
      const a=applyLoanPayment(l,205);t.eq(a.due,null,'dug podmiren');t.eq(a.paid,4,'rata koja je kasnila je plaćena');t.eq(loanPayAmt(a),200,'zatim iduća rata');
      const b=applyLoanPayment(a,250);t.eq(b.paid,5,'iduća rata plaćena');t.eq(b.overpay&&b.overpay.amt,50,'višak je preplata');t.eq(loanPayAmt(b),150,'preplata umanjuje iduću ratu');
    }),
    T('Plan otplate zatvara glavnicu',t=>{const r=loanSchedule({rate:222.67,irate:6.49,total:84,paid:27,first:'2024-07-31',day:'last',due:null},10897.16);t.eq(r.length,84);t.ok(Math.abs(r[83].amount-222.67)<1,`zadnja rata ${r[83].amount}`);})
  ]),
  S('stednja','Štednja',[
    T('Svaka vlastita aktivna ili dospjela štednja ima štedni račun koji se vidi na Računima',t=>{
      getSavings().filter(sv=>!sv.auth&&sv.status!=='closed'&&sv.owner===state.subj).forEach(sv=>{const a=sv.acc&&acc(sv.acc);
        t.ok(a&&a.type==='Štedni',`${sv.no}: štedni račun ${sv.acc||'—'}`);if(a)t.ok(visible().includes(a),`${sv.no}: račun ${a.id} je vidljiv (bez obzira na Broj računa)`);});
    }),
    T('Dospijeće: kraj mjeseca se ne prelijeva',t=>{t.eq(addMonths('2026-01-31',1),'2026-02-28');t.eq(addMonths('2026-11-27',12),'2027-11-27');}),
    T('EKS oročenja na 12 mj. jednak je nominalnoj stopi',t=>t.eq(eksOf(2.1,12,'orocenje'),2.1)),
    T('EKS rente s mjesečnom isplatom veći je od nominalne',t=>t.ok(eksOf(2.8,36,'renta','mjesečno')>2.8,'EKS > 2,80 %')),
    T('Kamata i renta (informativno)',t=>{t.eq(interestTo(10000,2.1,12),210);t.eq(rentPayout(40000,2.8,'mjesečno'),93.33);}),
    T('Promjenjiva stopa je 0,20 p.b. niža',t=>{const p=SAVINGS_PRODUCTS.find(x=>x.id==='klasicna');t.near(rateFor(p,'EUR',12,'promjenjiva'),rateFor(p,'EUR',12,'fiksna')-0.2,1e-9);}),
    T('Proizvodi nemaju najmanji iznos',t=>SAVINGS_PRODUCTS.forEach(p=>t.ok(!p.min&&Array.isArray(p.ccys),`${p.name}: samo popis valuta (ccys)`)))]),
  S('tecaj','Tečaj i konverzija (fxQuote)',[
    T('Kupnja deviza: prodajni tečaj, primljeni iznos zaokružen naviše',t=>{
      const q=fxQuote('EUR','USD',100,'from');if(!t.ok(q,'nema ponude za EUR → USD'))return;
      t.eq(q.sold,100,'prodano');t.ok(q.bought>=100*rateOf('USD','sell')-1e-9,'kupljeno ≥ iznos × prodajni tečaj');t.eq(Math.round(q.bought*100)/100,q.bought,'dvije decimale');
    }),
    T('Prodaja deviza: kupovni tečaj',t=>{const q=fxQuote('USD','EUR',100,'from');if(!t.ok(q,'nema ponude za USD → EUR'))return;t.eq(q.rateFrom,rateOf('USD','buy'));t.ok(q.bought>=100/rateOf('USD','buy')-1e-9,'iznos u korist klijenta');}),
    T('Pokriće deviznog naloga zaokruženo naniže',t=>{const e=payEur(100,'USD');t.ok(e<=100/rateOf('USD','sell')+1e-9,'pokriće ≤ iznos / prodajni');t.eq(payEur(50,'EUR'),50);})]),
  S('hub3','Uplatnica HUB-3',[
    T('Iznos u eurocentima (15 znamenki)',t=>{t.eq(hub3Cents(12.34),'000000000001234');t.eq(hub3Eur('000000000001234'),12.34);}),
    T('14 polja; zaglavlje HRVHUB30',t=>{t.eq(HUB3_FIELDS.length,14);t.eq(HUB3_FIELDS[0].max,8);}),
    T('Čitanje ispravnog teksta',t=>{const r=hub3Parse(hub3Text({amt:25.5,iban:'HR1210010051863000160'}));t.ok(r.ok,'parsiranje');t.eq(r.f&&r.f.iban,'HR1210010051863000160');t.eq(r.msgErr,'');}),
    T('CRLF i završni LF se prihvaćaju',t=>{const r=hub3Parse(hub3Text({amt:1,iban:'HR1210010051863000160'}).replace(/\n/g,'\r\n')+'\r\n');t.ok(r.ok&&!r.msgErr,'CRLF');}),
    T('Tekst koji nije HUB-3',t=>{const r=hub3Parse('NEŠTO DRUGO');t.ok(!r.ok&&r.notHub3,'notHub3');}),
    T('Provjera polja: predugo i nedozvoljeni znakovi',t=>{
      const r=hub3Parse(hub3Text({amt:1,iban:'HR1210010051863000160',desc:'X'.repeat(36)}));const e=hub3Check(r.f);
      t.ok(e.desc,'opis od 36 znakova');
      const r2=hub3Parse(hub3Text({amt:1,iban:'HR1210010051863000160',desc:'Račun #5'}));t.ok(hub3Check(r2.f).desc,'znak # nije dopušten');
      const r3=hub3Parse(hub3Text({amt:1,iban:'HR1210010051863000160'}));t.eq(Object.keys(hub3Check(r3.f)),[],'ispravna uplatnica nema grešaka');
    })]),
  S('i18n','Lokalizacija (locales/hr.json, locales/en.json)',[
    T('hr i en imaju iste ključeve, iste {oznake} i ispravne oblike množine',async t2=>{
      const get=async l=>{const r=await fetchFresh(`locales/${l}.json`);return r.ok?r.json():null;};
      const [hr,en]=await Promise.all([get('hr'),get('en')]);if(!t2.ok(hr&&en,'rječnici se mogu učitati'))return;
      const isPl=v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length&&Object.keys(v).every(k=>['one','few','other'].includes(k));
      const flat=(d,p='',o={})=>{Object.entries(d).forEach(([k,v])=>{if(v&&typeof v==='object'&&!Array.isArray(v)&&!isPl(v))flat(v,p+k+'.',o);else o[p+k]=v;});return o;};
      const H=flat(hr),E=flat(en),ph=v=>[...new Set(JSON.stringify(v).match(/\{\w+\}/g)||[])].sort().join();
      let n=0;const bad=m=>{if(n++<20)t2.fail(m);};
      Object.keys(H).forEach(k=>{
        if(!(k in E))return bad(`nema u en: ${k}`);
        if(ph(H[k])!==ph(E[k]))bad(`različite oznake: ${k}`);
        if(isPl(H[k])&&Object.keys(H[k]).sort().join()!=='few,one,other')bad(`hr množina: ${k}`);
        if(isPl(E[k])&&Object.keys(E[k]).sort().join()!=='one,other')bad(`en množina: ${k}`);
        if(typeof E[k]==='string'&&!E[k].trim())bad(`prazan prijevod: ${k}`);
      });
      Object.keys(E).forEach(k=>{if(!(k in H))bad(`samo u en: ${k}`);});
      t2.ok(Object.keys(H).length>100,`broj ključeva ${Object.keys(H).length}`);
      t2.ok(!JSON.stringify(en).includes('€')&&!JSON.stringify(hr).includes('€'),'bez znaka €');
    }),
    T('t() i tp(): oznake, množina, nepoznati ključ',t2=>{
      t2.eq(LANGS.map(l=>l[0]),['hr','en']);
      t2.ok(!t('shell.subjPersonal',{name:'X'}).includes('{name}'),'oznaka popunjena');
      t2.ok(tp('shell.badgeDrafts',3).startsWith('3 '),'množina s brojem');
      t2.eq(t('nepostojeci.kljuc'),'nepostojeci.kljuc','nepoznati ključ vraća ključ');
    })]),
  S('tema','Editor teme (paba-theme/1)',[
    T('Boje: samo hex i rgb(), sve ostalo odbijeno',t=>{
      t.eq(normColor('#FFF'),'#ffffff');t.eq(normColor('#B5121B'),'#b5121b');t.eq(normColor('rgb(255, 0, 0)'),'#ff0000');
      ['red','#12345g','rgb(300,0,0)','url(x)','#fff;}body{display:none'].forEach(v=>t.eq(normColor(v),null,v));
    }),
    T('Kontrast (WCAG)',t=>{t.eq(contrastRatio('#000000','#ffffff'),21);t.eq(contrastRatio('#777777','#777777'),1);}),
    T('Izvorna tema prolazi sve parove kontrasta',t=>{const b=baseTheme(),r=validateTheme(themeJson({base:b,vals:mergeTheme(b,null),name:'Izvorna',created:'2026-11-27T10:00:00'}),b);t.ok(r.ok,r.errors.join('; '));t.eq(r.diff.length,0,'razlike');}),
    T('Kriva shema i nepoznati token',t=>{
      const b=baseTheme();
      t.ok(!validateTheme({schema:'x',tokens:{light:{},dark:{}}},b).ok,'kriva shema je greška');
      const r=validateTheme({schema:THEME_SCHEMA,tokens:{light:{'--nepoznat':'#000000'},dark:{}}},b);
      t.ok(r.warnings.some(w=>w.includes('--nepoznat')),'upozorenje za nepoznati token');t.ok(r.ok,'nepoznati token samo upozorava');
    }),
    T('Vrijednost koja nije boja blokira uvoz',t=>{const r=validateTheme({schema:THEME_SCHEMA,tokens:{light:{'--brand':'red;}body{display:none'},dark:{}}},baseTheme());t.ok(!r.ok,'uvoz blokiran');}),
    T('Kontrast koji ne prolazi blokira uvoz',t=>{const r=validateTheme({schema:THEME_SCHEMA,tokens:{light:{'--text-3':'#f0f0f0'},dark:{}}},baseTheme());t.ok(!r.ok,'uvoz blokiran');t.ok(r.errors.some(e=>e.includes('--text-3')),'greška navodi --text-3');}),
    T('Ispravna promjena: razlika i prompt za Claude',t=>{
      const b=baseTheme(),r=validateTheme({schema:THEME_SCHEMA,name:'Test',created:'2026-11-30T10:00:00',tokens:{light:{'--brand':'#a3111a'},dark:{}}},b);
      if(!t.ok(r.ok,r.errors.join('; ')))return;
      t.eq(r.diff.map(d=>d.token),['--brand']);const p=themePrompt(r);
      t.ok(p.includes(`--brand ${b.light['--brand']} → #a3111a`),'prompt navodi promjenu');t.ok(p.includes('[data-theme=dark]: bez promjena'),'tamna tema bez promjena');
    }),
    T('CSS nacrta ne prelijeva svijetlu temu u tamnu i odbacuje nepoznato',t=>{
      const c=draftCss({light:{'--brand':'#a3111a','--x':'#000000','--text':'evil'},dark:{'--brand':'#ff0000'}});
      t.ok(c.includes(':root:not([data-theme=dark]){--brand:#a3111a}'),'svijetla tema');t.ok(c.includes(':root[data-theme=dark]{--brand:#ff0000}'),'tamna tema');
      t.ok(!c.includes('--x')&&!c.includes('evil'),'nepoznati token i neispravna vrijednost izostavljeni');
    }),
    T('Zaobljenja: 0–24 px, samo poznati tokeni, u :root',t=>{
      const b=baseTheme();
      t.ok(!validateTheme({schema:THEME_SCHEMA,tokens:{light:{},dark:{},shared:{'--radius-btn':'999px'}}},b).ok,'999px je greška');
      const r=validateTheme({schema:THEME_SCHEMA,tokens:{light:{},dark:{},shared:{'--radius-btn':'18px','--radius-x':'4px'}}},b);
      t.ok(r.ok,r.errors.join('; '));t.ok(r.diff.some(d=>d.token==='--radius-btn'&&d.to==='18px'),'razlika za --radius-btn');t.ok(r.warnings.some(w=>w.includes('--radius-x')),'nepoznati token upozorava');
      t.ok(draftCss({shared:{'--radius-field':'4px'}}).includes(':root{--radius-field:4px}'),'CSS nacrta');
    }),
    T('Prompt nacrta: nema ga bez promjena ni uz loš kontrast',t=>{
      const b=baseTheme();
      t.eq(draftPrompt(b,mergeTheme(b,null),{}),null,'bez promjena');
      t.eq(draftPrompt(b,mergeTheme(b,{light:{'--text-3':'#f0f0f0'}}),{}),null,'loš kontrast');
      const p=draftPrompt(b,mergeTheme(b,{shared:{'--radius-btn':'18px'}}),{name:'Okrugli gumbi'});
      t.ok(p&&p.includes('--radius-btn')&&p.includes('Okrugli gumbi'),'prompt s promjenom i nazivom');
    }),
    T('Automatski kontrast: popravlja i vraća nepotrebne promjene',t=>{
      const b=baseTheme();
      const r=fixContrast(mergeTheme(b,{light:{'--text-3':'#f0f0f0'}}));t.ok(r.ok,'popravljeno');t.eq(r.changes.map(c=>c.token),['--text-3']);
      const r2=fixContrast(mergeTheme(b,{light:{'--brand':'#ff8899'}}));t.ok(r2.ok,'brand popravljen');t.ok(!r2.changes.some(c=>c.token==='--on-brand'),'--on-brand nije nepotrebno mijenjan');
      t.ok(!fixContrast(mergeTheme(b,{light:{'--surface':'#333333'}})).ok,'tamna površina u svijetloj temi ne može se popraviti samo tekstom');
    }),
    T('Prijedlozi: nijanse s oznakom kontrasta i povezane nijanse',t=>{
      const b=baseTheme(),v=mergeTheme(b,null),sh=shadesFor(v,'light','--brand');
      t.ok(sh.length>=8,'barem 8 nijansi');t.ok(sh.some(x=>x.ok)&&sh.some(x=>!x.ok),'neke prolaze, neke ne');
      t.ok(sh.every(x=>/^#[0-9a-f]{6}$/.test(x.c)),'boje su #rrggbb');
      const r=relatedFor(mergeTheme(b,{light:{'--brand':'#1f5fbf'}}),'light','--brand');
      t.eq(r.changes.map(c=>c.token),['--brand-hover','--brand-bg']);t.ok(r.ok,'usklađene nijanse prolaze kontrast');
      t.eq(relatedFor(v,'light','--text'),null,'tekst nema povezane nijanse');
    }),
    T('JSON izvoza ima puni skup tokena i popis promjena',t=>{const b=baseTheme(),v=mergeTheme(b,{light:{'--brand':'#a3111a'}}),j=themeJson({base:b,vals:v,name:'T',created:'x'});t.eq(j.schema,THEME_SCHEMA);t.eq(Object.keys(j.tokens.light).length,COLOR_TOKENS.length);t.eq(j.changed.light,['--brand']);})]),
  S('tema-css','Editor teme: styles.css i rezerva (styles_default.css)',[
    T('Zamjena tokena mijenja samo pravila tokena',t=>{
      const css=':root{--bg:#fff;--x:1px;--radius:10px}\n[data-theme=dark]{--bg:#111}\n.a{color:#fff}',b=baseTheme();
      t.ok(cssTokens(css).errors.length,'nepotpuna pravila tokena su greška');
      t.ok(cssWithTokens('body{}',mergeTheme(b,null)).errors.length,'bez pravila tokena nema izvoza');
    }),
    T('styles.css i styles_default.css: svi tokeni, zadana tema prolazi kontrast, izvoz bez promjena je isti',async t=>{
      const get=async p=>{const r=await fetchFresh(p);return r.ok?r.text():null;};
      const [css,bk]=await Promise.all([get('styles.css'),get('styles_default.css')]);
      if(!t.ok(css&&bk,'datoteke se mogu učitati'))return;
      const a=cssTokens(css),d=cssTokens(bk);t.eq(a.errors,[],'styles.css');t.eq(d.errors,[],'styles_default.css');
      t.ok(checkContrast(d.vals).every(c=>c.ok),'zadana tema prolazi kontrast');
      const same=cssWithTokens(css,a.vals);t.ok(same.css===css&&!same.changed.length,'izvoz bez promjena je isti kao styles.css');
      const v=JSON.parse(JSON.stringify(a.vals));v.light['--brand']='#a3111a';v.shared['--radius-btn']='16px';
      const r=cssWithTokens(css,v);t.eq(r.changed.map(c=>c.token),['--brand','--radius-btn']);
      t.eq(r.css.split('\n').slice(2).join('\n'),css.split('\n').slice(2).join('\n'),'ostala pravila nepromijenjena');
      t.eq(cssTokens(r.css).vals.light['--brand'],'#a3111a','nova vrijednost u :root');
    })]),
  S('tema-nav','Editor teme: navigacija',[
    T('Premještanje ostaje na istoj razini, nazivi i ikone u razlici',t=>{
      const b=navFrom(SHELL_NAV),g=b.find(n=>n.gid);
      if(!t.ok(g,'navigacija ima grupu'))return;
      const top=navMove(b,'mjenjacnica',0);t.eq(top[0].id,'mjenjacnica','glavna stavka na prvom mjestu');
      const sub=navMove(b,g.items[1].id,0),sg=sub.find(n=>n.gid===g.gid);t.eq(sg.items[0].id,g.items[1].id,'podstavka premještena unutar grupe');
      t.eq(sub.length,b.length,'broj glavnih stavki isti');
      const d=navDiff(b,navSet(navSet(top,'racuni','l','Moji računi'),'racuni','i','home'));
      t.eq(d.map(x=>x.type),['order','label','icon']);t.eq(navDiff(b,b).length,0,'zadana navigacija nema razlika');
      t.ok(SHELL_NAV.flatMap(n=>n.items||[n]).every(n=>NAV_ICONS.includes(n.i)),'izvorne ikone su u biraču');
    }),
    T('Uvoz navigacije: iste stavke, naziv 1–40 znakova, ikona s popisa',t=>{
      const b=navFrom(SHELL_NAV);
      t.eq(validateNav(navMove(b,'izvodi',0),b).errors,[],'ispravan redoslijed');
      t.ok(validateNav(b.slice(1),b).errors.length,'stavka koja nedostaje je greška');
      t.ok(validateNav(b.concat([{id:'novo',l:'Novo',i:'home'}]),b).errors.length,'nova stavka je greška');
      t.ok(validateNav(navSet(b,'racuni','l',''),b).errors.length,'prazan naziv je greška');
      t.ok(validateNav(navSet(b,'racuni','i','x"><script>'),b).errors.length,'ikona izvan popisa je greška');
      const moved=JSON.parse(JSON.stringify(b));moved.push(moved.find(n=>n.gid).items.pop());
      t.ok(validateNav(moved,b).errors.length,'podstavka izvan grupe je greška');
    }),
    T('Navigacija u JSON-u, uvozu i promptu',t=>{
      const b=Object.assign(baseTheme(),{nav:navFrom(SHELL_NAV)}),v=mergeTheme(b,{nav:navSet(navMove(b.nav,'stednja',0),'racuni','i','home')});
      const j=themeJson({base:b,vals:v,name:'Nav',created:'2026-12-01T10:00:00'});
      t.ok(Array.isArray(j.nav),'JSON ima nav');t.ok(j.changed.nav.includes('racuni'),'popis promjena navodi stavku');
      const r=validateTheme(JSON.parse(JSON.stringify(j)),b);t.ok(r.ok,r.errors.join('; '));t.eq(r.navDiff.length,2,'razlike navigacije');
      const p=draftPrompt(b,v,{name:'Nav'});t.ok(p&&p.includes('SHELL_NAV'),'prompt navodi SHELL_NAV');t.ok(p&&p.includes('layout-dashboard → home'),'prompt navodi ikonu');
      t.ok(p&&!p.includes(':root:'),'bez promjena tokena nema bloka za styles.css');
      t.ok(validateTheme({schema:THEME_SCHEMA,tokens:{light:{},dark:{}}},b).ok,'tema bez navigacije ostaje ispravna');
    })]),
  S('pain','Datoteka naloga pain.001',[
    T('Generirana datoteka prolazi provjeru',t=>{
      const a=payAccounts()[0];if(!t.ok(a,'nema računa za plaćanje'))return;
      const g=painGen({acc:a,n:3,date:TODAY,fx:false,sal:false,err:'none',seq:9001});
      const r=painParse(g.xml,g.file,{today:TODAY,accounts:payAccounts(),ibanOk,rates:payRates()});
      t.eq(r.msgErr.length,0,'greške poruke');t.eq(r.groups.length>=1,true,'barem jedna grupa');
      const txs=r.groups.flatMap(x=>x.txs);t.eq(txs.length,3,'broj naloga');t.eq(txs.filter(x=>x.err&&x.err.length).length,0,'nalozi s greškom');
    }),
    T('Namjerne greške naloga se prijavljuju',t=>{
      const a=payAccounts()[0];if(!a)return t.skip('nema računa');
      const g=painGen({acc:a,n:2,date:TODAY,fx:false,sal:false,err:'tx',seq:9002});
      const r=painParse(g.xml,g.file,{today:TODAY,accounts:payAccounts(),ibanOk,rates:payRates()});
      t.ok(r.groups.flatMap(x=>x.txs).some(x=>x.err&&x.err.length),'barem jedan nalog s greškom');
    }),
    T('Datum u prošlosti je greška grupe',t=>{
      const a=payAccounts()[0];if(!a)return t.skip('nema računa');
      const g=painGen({acc:a,n:1,date:TODAY,fx:false,sal:false,err:'none',seq:9003});
      const r=painParse(g.xml,g.file,{today:addDays(TODAY,1),accounts:payAccounts(),ibanOk,rates:payRates()});
      t.ok(r.groups.some(x=>(x.err||[]).length),'grupa s datumom prije današnjeg ima grešku');
    }),
    T('Nije XML',t=>{const r=painParse('<a','x.xml',{today:TODAY,accounts:[],ibanOk,rates:{}});t.ok(r.msgErr.length>0,'poruka o grešci');}),
    T('Račun platitelja postoji u storeu',t=>t.ok(acc(payAccounts()[0]&&payAccounts()[0].id),'payAccounts()[0]'))])
];
