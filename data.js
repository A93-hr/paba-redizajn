const $=s=>document.querySelector(s);
const nf=new Intl.NumberFormat('hr-HR',{minimumFractionDigits:2,maximumFractionDigits:2});
const eur=n=>(n>0?'+':n<0?'−':'')+nf.format(Math.abs(n))+' EUR';
const money=n=>(n<0?'−':'')+nf.format(Math.abs(n))+' EUR';
const pad=n=>String(n).padStart(2,'0');
const toIso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const fromIso=s=>{const p=s.split('-').map(Number);return new Date(p[0],p[1]-1,p[2],12);};
const addDays=(s,n)=>{const d=fromIso(s);d.setDate(d.getDate()+n);return toIso(d);};
const lastDay=(y,m0)=>toIso(new Date(y,m0+1,0,12));
const shortDate=s=>{const d=fromIso(s);return `${d.getDate()}. ${d.getMonth()+1}.`;};
const fmtLong=s=>new Intl.DateTimeFormat('hr-HR',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(fromIso(s));
function plural(n,one,few,many){const a=n%10,b=n%100;if(a===1&&b!==11)return one;if(a>=2&&a<=4&&(b<10||b>=20))return few;return many;}
const r2=n=>Math.round(n*100)/100;

// Mock "danas" i sat: datum je fiksan, vrijeme kreće od 14:45 i teče stvarno
const TODAY='2026-11-27';
const LOADED=Date.now();
const nowHM=()=>{const m=14*60+45+Math.floor((Date.now()-LOADED)/60000);return `${pad(Math.floor(m/60)%24)}:${pad(m%60)}`;};
const nowHMS=()=>{const s=(14*60+45)*60+Math.floor((Date.now()-LOADED)/1000);return `${pad(Math.floor(s/3600)%24)}:${pad(Math.floor(s/60)%60)}:${pad(s%60)}`;};
const nowTs=()=>`${TODAY} ${nowHMS()}`;
const USER='MARKO HORVAT'; // prijavljeni korisnik (ovlaštena osoba), upisuje se u povijest naloga

const ACCOUNTS=[
{id:'A',owner:'firma',name:'Primarni transakcijski',iban:'HR72 2408 0021 1001 2230 1',type:'Transakcijski',avail:28996.35,bal:12251.02,limit:20000,res:3254.67,fx:[['USD',1204.10],['GBP',310],['CZK',0],['BAM',0]]},
{id:'B',owner:'firma',name:'Sekundarni transakcijski',iban:'HR45 2408 0021 1000 4567 2',type:'Transakcijski',avail:11276.85,bal:11241.19,incoming:35.66},
{id:'F',owner:'firma',name:'Oročena štednja',iban:'HR63 2408 0021 8000 0714 5',type:'Štedni',avail:25000,bal:25000},
{id:'H',owner:'firma',name:'Kredit za obrtna sredstva',iban:'HR55 2408 0021 6000 0987 6',type:'Kreditni',avail:0,bal:-42500,principal:70000,rate:1250,due:'2026-12-15'},
{id:'C',owner:'firma',name:'PDV rezerva',iban:'HR40 2408 0021 5000 0421 3',type:'Namjenski',avail:6420,bal:6420},
{id:'D',owner:'firma',name:'Projekt Samobor',iban:'HR26 2408 0021 5000 0592 0',type:'Namjenski',avail:18300.40,bal:18300.40},
{id:'E',owner:'firma',name:'Escrow · nekretnina',iban:'HR75 2408 0021 7000 0633 1',type:'Namjenski',avail:0,bal:45000,blocked:true},
{id:'G',owner:'firma',name:'Pričuva',iban:'HR68 2408 0021 1000 0888 3',type:'Transakcijski',avail:4149.80,bal:-850.20,limit:5000},
{id:'P1',owner:'osoba',name:'Tekući račun',iban:'HR31 2408 0023 1001 2345 6',type:'Transakcijski',avail:4140.55,bal:2140.55,limit:2000},
{id:'P2',owner:'osoba',name:'Žiro račun',iban:'HR57 2408 0023 2004 5678 1',type:'Transakcijski',avail:860,bal:860},
{id:'P3',owner:'osoba',name:'Štednja',iban:'HR27 2408 0023 5007 8901 2',type:'Štedni',avail:6500,bal:6500},
{id:'P4',owner:'osoba',name:'Stambeni kredit',iban:'HR59 2408 0023 4001 1223 3',type:'Kreditni',avail:0,bal:-105916.04,principal:120000,rate:640.18,due:'2026-12-10'}];
const acc=id=>ACCOUNTS.find(a=>a.id===id);
// Štednja i kredit primaju samo uplatu (interni nalog s transakcijskog računa)
const isDepTarget=a=>!!a&&(a.type==='Štedni'||a.type==='Kreditni');
const partija=a=>a.iban.replace(/\s/g,'').slice(11);
const ibanRaw=a=>a.iban.replace(/\s/g,'');

const CP={'Kovač obrt':'HR12 2340 0091 1100 1234 5','Tehnomont d.o.o.':'HR47 2330 0031 1000 4321 0','Pekara Samobor j.d.o.o.':'HR19 2360 0001 1015 5544 3','Auto centar Zaprešić d.o.o.':'HR52 2484 0081 1104 2211 9','Gradnja Plus d.o.o.':'HR70 2500 0091 1013 9988 2','Hotel Kaštel d.o.o.':'HR91 2390 0011 1003 3344 5','Metalis d.o.o.':'HR35 2402 0061 1100 7766 1','Links d.o.o.':'HR83 2360 0001 1019 8765 4','Elipso d.o.o.':'HR21 2402 0061 1103 4567 8','Studio Dizajn j.d.o.o.':'HR28 2340 0091 1108 3344 6','HEP-Opskrba d.o.o.':'HR42 2340 0091 1100 0000 1','A1 Hrvatska d.o.o.':'HR57 2340 0091 1101 2222 3','Zagrebački holding d.o.o.':'HR64 2360 0001 1013 0000 4','Porezna uprava':'HR12 1001 0051 8630 0016 0','Nekretnine Zagreb d.o.o.':'HR61 2360 0001 1023 4567 8','Leasing d.d.':'HR29 2402 0061 1000 1111 2','Bauhaus Zagreb':'HR75 2500 0091 1012 3456 7','Pevex d.d.':'HR38 2340 0091 1102 3456 9','Samoborska razvojna d.o.o.':'HR90 2484 0081 1100 9876 5','Primarni transakcijski (vlastiti)':'HR72 2408 0021 1001 2230 1','PDV rezerva (vlastiti)':'HR40 2408 0021 5000 0421 3','Štednja (vlastiti)':'HR27 2408 0023 5007 8901 2','Tekući račun (vlastiti)':'HR31 2408 0023 1001 2345 6','Kredit za obrtna sredstva (vlastiti)':'HR55 2408 0021 6000 0987 6','Stambeni kredit (vlastiti)':'HR59 2408 0023 4001 1223 3'};
const CP_CITY={'Kovač obrt':'Samobor','Tehnomont d.o.o.':'Pula','Pekara Samobor j.d.o.o.':'Samobor','Auto centar Zaprešić d.o.o.':'Zaprešić','Gradnja Plus d.o.o.':'Zagreb','Hotel Kaštel d.o.o.':'Split','Metalis d.o.o.':'Varaždin','Links d.o.o.':'Zagreb','Elipso d.o.o.':'Zagreb','Studio Dizajn j.d.o.o.':'Zagreb','HEP-Opskrba d.o.o.':'Zagreb','A1 Hrvatska d.o.o.':'Zagreb','Zagrebački holding d.o.o.':'Zagreb','Porezna uprava':'Zagreb','Nekretnine Zagreb d.o.o.':'Zagreb','Leasing d.d.':'Zagreb','Bauhaus Zagreb':'Zagreb','Pevex d.d.':'Sesvete','Samoborska razvojna d.o.o.':'Samobor'};

const TX=[
{id:1,d:'2026-11-27',tm:'14:32',t:'Uplata kupca · račun 114-1-1',cp:'Kovač obrt',ref:'HR01 114-1-1',kind:'SEPA Inst',amt:88.17,st:'ok',acc:'A',ic:'arrow-down-left'},
{id:32,d:'2026-11-27',tm:'13:40',t:'Informatička oprema · račun 4471',cp:'Links d.o.o.',ref:'HR00 4471',kind:'Nacionalni',amt:-480,st:'pend',acc:'A',ic:'device-laptop'},
{id:2,d:'2026-11-27',tm:'13:05',t:'QA L24 vop',cp:'Test primatelj',iban:'HR45 2408 0021 1000 4567 2',ref:'HR99',kind:'SEPA Inst',amt:-1,st:'ok',acc:'A',ic:'send',vop:'Potpuno podudaranje'},
{id:3,no:'999510',d:'2026-11-27',tm:'11:53',t:'Konverzija USD → EUR',desc:'Kupoprodaja valute za pokriće 840/1.123107 - 978/1.000000',sub:'Pokriće naloga · tečaj 1,123107',cp:'Partner banka',kind:'Konverzija',amt:-0.89,orig:'+1,00 USD',st:'ok',acc:'A',ic:'arrows-exchange',fx:'1 EUR = 1,123107 USD'},
{id:4,d:'2026-11-27',tm:'11:48',t:'Naknada za doznaku u USD',sub:'Nalog 308',cp:'Partner banka',kind:'Naknada',amt:-10,st:'ok',acc:'A',ic:'receipt'},
{id:5,d:'2026-11-27',tm:'11:47',t:'QA L24 usd',cp:'Test primatelj USD',iban:'HR33 2340 0091 1100 5555 1',ref:'HR00 24-1',kind:'Nacionalni',amt:-0.89,orig:'1,00 USD',st:'ok',acc:'A',ic:'world',fx:'1 EUR = 1,123107 USD'},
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
{id:19,d:'2026-11-24',tm:'12:00',t:'Prijenos za PDV',cp:'Primarni transakcijski (vlastiti)',kind:'Interni',amt:2310.55,st:'ok',acc:'C',ic:'arrows-right-left'},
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
{id:44,d:'2026-12-15',tm:'08:00',t:'Plaće · prosinac',sub:'JOPPD · 3 primatelja',cp:'Zaposlenici (3)',ref:'HR69 1101-2026-12',kind:'Skupni',amt:-4820,st:'sched',acc:'A',ic:'users'}];
TX.forEach(t=>{if(!t.iban&&CP[t.cp])t.iban=CP[t.cp];if(!t.city&&CP_CITY[t.cp])t.city=CP_CITY[t.cp];});

// Generator povijesti prometa (deterministički, siječanj 2025. – studeni 2026.)
(function gen(){
  let seed=20261127;
  const R=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  const ri=(a,b)=>a+Math.floor(R()*(b-a+1)),rf=(a,b)=>Math.round((a+R()*(b-a))*100)/100,pick=a=>a[Math.floor(R()*a.length)];
  const tm=()=>`${pad(ri(7,19))}:${pad(ri(0,59))}`;
  const CUST=['Kovač obrt','Tehnomont d.o.o.','Pekara Samobor j.d.o.o.','Auto centar Zaprešić d.o.o.','Gradnja Plus d.o.o.','Hotel Kaštel d.o.o.'];
  const SUP=[{t:'Materijal za proizvodnju',cp:'Metalis d.o.o.',a:[300,1800],ic:'truck'},{t:'Informatička oprema',cp:'Links d.o.o.',a:[150,1500],ic:'device-laptop'},{t:'Uredski materijal',cp:'Elipso d.o.o.',a:[40,300],ic:'paperclip'},{t:'Usluge dizajna',cp:'Studio Dizajn j.d.o.o.',a:[200,900],ic:'palette'}];
  let id=1000,inv=40;
  const add=(a,d,time,t,cp,amt,kind,ic,x)=>TX.push(Object.assign({id:id++,d,tm:time,t,cp,iban:CP[cp],city:CP_CITY[cp],amt,st:'ok',acc:a,kind,ic},x||{}));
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
      add('C',day(24),'12:00','Prijenos za PDV','Primarni transakcijski (vlastiti)',p,'Interni','arrows-right-left');
      add('C',day(25),'08:55','PDV · '+pN,'Porezna uprava',-p,'Nacionalni','building-bank',{ref:`HR68 1201-${ym}`});
      add('B',day(20),'09:15','Najam ureda','Nekretnine Zagreb d.o.o.',-1200,'Nacionalni','home',{ref:`HR01 ${ym}`});
      add('B',day(3),'08:00','Leasing vozila','Leasing d.d.',-389.4,'Nacionalni','car',{ref:'HR01 L-7781'});
      add('A',day(15),'10:00','Uplata na Kredit za obrtna sredstva - 1600009876','Kredit za obrtna sredstva (vlastiti)',-1250,'Interni','building-bank');
      add('H',day(15),'10:00','Uplata na Kredit za obrtna sredstva - 1600009876','Primarni transakcijski (vlastiti)',1250,'Interni','arrows-right-left');
      add('F',day(1),'00:10','Kamata na štednju','Partner banka',rf(10,14),'Kamata','percentage');
      add('G',day(26),'00:05','Kamata na prekoračenje','Partner banka',-rf(4,9),'Kamata','receipt');
      if(m%3===1)add('D',day(19),'13:40','Uplata investitora','Samoborska razvojna d.o.o.',9000,'Nacionalni','arrow-down-left',{ref:'HR00 INV'});
    }
    const lim=ym===cur?24:last;
    for(let i=0,n=ri(6,10);i<n;i++){inv++;const d=day(ri(1,lim));add('A',d,tm(),`Uplata kupca · račun ${inv}-1-1`,pick(CUST),rf(200,2700),R()<.5?'SEPA Inst':'Nacionalni','arrow-down-left',Object.assign({ref:`HR01 ${inv}-1-1`},R()<.1?{vd:addDays(d,1)}:{}));}
    for(let i=0,n=ri(2,5);i<n;i++){const s=pick(SUP);add('A',day(ri(1,lim)),tm(),s.t,s.cp,-rf(s.a[0],s.a[1]),'Nacionalni',s.ic,{ref:`HR00 ${ri(1000,9999)}`});}
    for(let i=0,n=ri(0,2);i<n;i++){inv++;add('B',day(ri(1,lim)),tm(),`Uplata kupca · račun ${inv}-1-1`,pick(CUST),rf(300,2500),'Nacionalni','arrow-down-left',{ref:`HR01 ${inv}-1-1`});}
    for(let i=0,n=ri(1,3);i<n;i++)add('D',day(ri(1,lim)),tm(),'Građevinski materijal',pick(['Bauhaus Zagreb','Pevex d.d.']),-rf(150,2200),'Nacionalni','tool',{ref:`HR00 R-${ri(10000,99999)}`});
    for(let i=0,n=ri(1,3);i<n;i++)add('G',day(ri(1,lim)),tm(),'Gorivo','INA d.d.',-rf(50,120),'Kartica','gas-station');
  }
})();

// Povijest prometa fizičke osobe (zaseban generator da se ne mijenja promet firme)
(function genOsoba(){
  let seed=31122026;
  const R=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  const ri=(a,b)=>a+Math.floor(R()*(b-a+1)),rf=(a,b)=>Math.round((a+R()*(b-a))*100)/100,pick=a=>a[Math.floor(R()*a.length)];
  const tm=()=>`${pad(ri(7,20))}:${pad(ri(0,59))}`;
  let id=5000;
  const add=(a,d,time,t,cp,amt,kind,ic,x)=>TX.push(Object.assign({id:id++,d,tm:time,t,cp,iban:CP[cp],city:CP_CITY[cp],amt,st:'ok',acc:a,kind,ic},x||{}));
  const firma=acc('A').iban,cur=TODAY.slice(0,7);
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
      add('P1',day(10),'08:30','Uplata na Stambeni kredit - 3400112233','Stambeni kredit (vlastiti)',-640.18,'Interni','building-bank');
      add('P4',day(10),'08:30','Uplata na Stambeni kredit - 3400112233','Tekući račun (vlastiti)',640.18,'Interni','arrows-right-left');
      add('P1',day(last),'23:50','Naknada za vođenje računa','Partner banka',-2.5,'Naknada','receipt');
      if(m%4===2)add('P2',day(ri(5,25)),tm(),'Honorar · dizajn','Studio Dizajn j.d.o.o.',rf(300,800),'Nacionalni','arrow-down-left',{ref:`HR00 ${ym}`});
    }
    const lim=ym===cur?24:last;
    for(let i=0,n=ri(5,9);i<n;i++){const s=pick(['Konzum','Lidl','Kaufland']);add('P1',day(ri(1,lim)),tm(),'Namirnice',s,-rf(12,110),'Kartica','shopping-cart');}
    for(let i=0,n=ri(1,2);i<n;i++)add('P1',day(ri(1,lim)),tm(),'Gorivo','INA d.d.',-rf(40,70),'Kartica','gas-station');
    if(R()<.5)add('P2',day(ri(1,lim)),tm(),'Ljekarna','Ljekarna Varaždin',-rf(8,40),'Kartica','first-aid-kit');
  }
})();

// Stanje nakon svake izvršene stavke (u pravoj aplikaciji dolazi iz corea)
function computeBalances(a){let run=a.bal;TX.filter(t=>t.acc===a.id).sort((x,y)=>(y.d+y.tm).localeCompare(x.d+x.tm)||y.id-x.id).forEach(t=>{if(t.st==='ok'){t.balAfter=r2(run);run-=t.amt;}else t.balAfter=null;});}
ACCOUNTS.forEach(computeBalances);

// Dodatna polja naloga (u pravoj aplikaciji dolaze iz corea)
const FEE={inst:0.29,nat:0.2,fx:10}; // mock tarifa po nalogu; interni prijenos bez naknade
const ORDER_KINDS=['SEPA Inst','SEPA','Nacionalni','Devizni','Skupni','Interni'];
const isOrder=t=>t.amt<0&&ORDER_KINDS.includes(t.kind); // nalog koji je zadao korisnik
const PURPOSE={SALA:'Plaća',TAXS:'Porez',VATX:'PDV',SUPP:'Plaćanje dobavljaču',ELEC:'Električna energija',PHON:'Telefon',WTER:'Voda',RENT:'Najam',INTC:'Prijenos unutar tvrtke',LOAR:'Otplata kredita'};
const SUPPLIERS=['Metalis d.o.o.','Links d.o.o.','Elipso d.o.o.','Studio Dizajn j.d.o.o.','Studio Dizajn','Bauhaus Zagreb','Pevex d.d.'];
const entryOf=t=>(t.audit||[]).find(x=>x.a==='UNOS'||x.a==='UVOZ DATOTEKE');
function feeOf(t){if(!isOrder(t))return null;if(t.kind==='Interni')return 0;if(t.orig)return FEE.fx;return t.kind==='SEPA Inst'?FEE.inst:FEE.nat;}
function purposeOf(t){
  if(!isOrder(t))return null;
  if(t.kind==='Skupni')return['SALA','SALA'];
  if(t.kind==='Interni')return /kredit/i.test(t.cp)?['LOAR',null]:acc(t.acc).owner==='firma'?['INTC','INTC']:null;
  if(t.cp==='Porezna uprava')return['TAXS',/^PDV/.test(t.t)?'VATX':'TAXS'];
  if(t.cp==='HEP-Opskrba d.o.o.')return['ELEC','SUPP'];
  if(t.cp==='A1 Hrvatska d.o.o.')return['PHON','SUPP'];
  if(t.cp==='Zagrebački holding d.o.o.')return['WTER','SUPP'];
  if(/^Najam/.test(t.t))return['RENT','SUPP'];
  if(SUPPLIERS.includes(t.cp))return['SUPP','SUPP'];
  return null;
}
function tsAt(d,tm,sec){const [h,m]=tm.split(':').map(Number),x=fromIso(d);x.setHours(h,m,0,0);x.setSeconds(sec);return `${toIso(x)} ${pad(x.getHours())}:${pad(x.getMinutes())}:${pad(x.getSeconds())}`;}
// Povijest iz datuma i vremena stavke: potpis nekoliko sekundi nakon unosa, izvršenje nakon potpisa
function auditOf(t){
  if(!isOrder(t))return[];
  const k=t.id*37,g=5+k%13,A=(a,ts)=>({u:USER,a,ts});
  if(t.st==='draft')return[A('UNOS',tsAt(t.d,t.tm,k%50))];
  if(t.st==='sched'){const e=addDays(TODAY,-(1+t.id%6));return[A('UNOS',tsAt(e,t.tm,k%50)),A('POTPIS',tsAt(e,t.tm,k%50+g))];}
  const x=k%60;
  if(t.st==='pend')return[A('UNOS',tsAt(t.d,t.tm,x-g)),A('POTPIS',tsAt(t.d,t.tm,x))];
  const sg=x-(t.exec==='Instant'?2+k%5:60*(5+k%40));
  return[A('UNOS',tsAt(t.d,t.tm,sg-g)),A('POTPIS',tsAt(t.d,t.tm,sg)),A(t.st==='rej'?'ODBIJANJE':'IZVRŠENJE',tsAt(t.d,t.tm,x))];
}
TX.forEach(t=>{
  t.fee=t.fee??feeOf(t);
  t.exec=ORDER_KINDS.includes(t.kind)?(t.kind==='SEPA Inst'?'Instant':'Standardno'):null;
  t.costOpt=t.orig&&isOrder(t)?'SHA':null;
  const p=purposeOf(t);t.purpose=p?p[0]:null;t.purposeCat=p?p[1]:null;
  t.audit=auditOf(t);
});

const ST={ok:['Izvršen','b-ok'],pend:['U obradi','b-pend'],rej:['Odbijen','b-rej'],sched:['U najavi','b-sched'],draft:['Nepotpisan','b-draft']};
const ST_PDF={ok:'NALOG IZVRŠEN',pend:'NALOG U OBRADI',rej:'NALOG ODBIJEN',sched:'NALOG U NAJAVI',draft:'NALOG NEPOTPISAN'};
const OPEN_ST=['pend','draft','sched'];
// Mock zaposlenici za isplatu plaća u generatoru pain.001; IBAN s ispravnim kontrolnim brojem
function hrIban(bank,acct){let m=0;for(const ch of bank+acct+'172700')m=(m*10+ +ch)%97;return ('HR'+pad(98-m)+bank+acct).replace(/(.{4})/g,'$1 ').trim();}
const EMPLOYEES=[{name:'Ivana Novak',city:'Varaždin',iban:hrIban('2340009','3201456781')},{name:'Marko Kovačević',city:'Čakovec',iban:hrIban('2360000','3105559874')},{name:'Petra Babić',city:'Varaždin',iban:hrIban('2402006','3112345670')}];
const ST_CODE={draft:1,pend:3,sched:5,ok:7,rej:9};

const state={subj:localStorage.getItem('subject')==='osoba'?'osoba':'firma',cur:{},acc:'A',type:'all',period:'month',from:null,to:null,q:'',sel:null,sort:null,picked:new Set(),n:Math.min(8,Math.max(1,+(localStorage.getItem('mockAccounts')||2)))};
// Firma prikazuje prvih n računa (mock postavka), fizička osoba sve svoje
const visible=()=>{const l=ACCOUNTS.filter(a=>a.owner===state.subj);return state.subj==='firma'?l.slice(0,state.n):l;};
const accN=()=>visible().length;
const isVisible=id=>visible().some(a=>a.id===id);
const totalAvail=()=>visible().filter(a=>!a.blocked&&a.type!=='Kreditni').reduce((s,a)=>s+a.avail,0);