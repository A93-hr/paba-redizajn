/* Light copy of ../js/dev/testovi-vizual.js: also checks the Light list table (.l-table). */
/* Dev → Testovi, group "Vizual": the visual style rules from CLAUDE.md and docs/accessibility.md checked on every screen
   (optionally in both themes) with computed styles: EUR instead of €, Priljevi/Odljevi, amount fields, table rows without
   lines (line only on hover and selection), menus with descriptions, target size, text contrast; plus theme tokens
   and status colours. */
import {SCREEN_ROUTES} from './testovi-ekrani.js';
import {frame,go,isShown,shownView} from './test-lib.js';
const T=(name,fn)=>({name,fn});
const qa=(sel,root)=>[...(root||document).querySelectorAll(sel)];
const COLOR_TOKENS=['--bg','--surface','--surface-2','--text','--text-2','--text-3','--border','--border-2','--brand','--brand-hover','--brand-bg','--on-brand','--ok','--ok-bg','--warn','--warn-bg','--danger','--danger-bg','--focus','--pick-bg'];
export async function setTheme(th){const h=document.documentElement;if(th&&h.dataset.theme!==th){h.dataset.theme=th;await frame();}}

/* ---- Colour helpers ---- */
function rgba(s){const m=String(s).match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[,\s/]+/).filter(Boolean).map(Number);return{r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1};}
const lum=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b);};
const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);};
const over=(fg,bg)=>({r:fg.r*fg.a+bg.r*(1-fg.a),g:fg.g*fg.a+bg.g*(1-fg.a),b:fg.b*fg.a+bg.b*(1-fg.a),a:1});
// Effective background: first opaque background up the tree; null when an image or gradient is in the way
function bgOf(el){
  const layers=[];
  for(let e=el;e;e=e.parentElement){const cs=getComputedStyle(e);if(cs.backgroundImage&&cs.backgroundImage!=='none')return null;const c=rgba(cs.backgroundColor);if(c&&c.a>0){layers.push(c);if(c.a>=1)break;}}
  let base={r:255,g:255,b:255,a:1};if(!layers.length)return rgba(getComputedStyle(document.body).backgroundColor)||base;
  base=layers[layers.length-1].a>=1?layers.pop():base;
  while(layers.length)base=over(layers.pop(),base);
  return base;
}
const transparent=c=>{const x=rgba(c);return !x||x.a===0;};
const tokenColor=name=>{const p=document.createElement('span');p.style.color=`var(${name})`;document.body.appendChild(p);const c=getComputedStyle(p).color;p.remove();return c;};

function routeTests(hash,theme){
  const at=async()=>{await go(hash);await setTheme(theme);return shownView()[0];};
  return[
    T('Valuta je EUR (nikad €); Priljevi/Odljevi',async t=>{
      // Text of documents (Markdown in Dokumentacija) quotes the rules themselves, so it is left out
      const v=await at();if(!v)return;const c=v.cloneNode(true);c.querySelectorAll('.md-body,pre,code').forEach(e=>e.remove());const txt=c.textContent;
      t.ok(!txt.includes('€'),'na ekranu se pojavljuje znak €');
      const bad=txt.match(/\b(prilivi?|odlivi?)\b/i);t.ok(!bad,`pogrešan oblik "${bad&&bad[0]}" (Priljevi/Odljevi)`);
    }),
    T('Polja iznosa: desno poravnata, numerička tipkovnica, valuta iste visine',async t=>{
      const v=await at();if(!v)return;const l=qa('input.amtin',v).filter(isShown);if(!l.length)return t.skip('nema polja iznosa');
      l.forEach(i=>{
        t.eq(getComputedStyle(i).textAlign,'right',`#${i.id} poravnanje`);t.eq(i.getAttribute('inputmode'),'numeric',`#${i.id} inputmode`);
        const row=i.closest('.np-row,.fx-in,.qp-amt,.fgrid');const cur=row&&row.querySelector('.amt-cur');
        if(cur&&isShown(cur))t.near(cur.getBoundingClientRect().height,i.getBoundingClientRect().height,1,`#${i.id}: visina polja valute`);
      });
    }),
    T('Tablice: bez crta između redaka, crta samo na hover i odabir',async t=>{
      const v=await at();if(!v)return;
      const rows=qa('.tbl tbody tr,.stmt-table tbody tr,.ptbl tbody tr,.fx-rates tbody tr,.l-table tbody tr',v).filter(isShown);if(!rows.length)return t.skip('nema tablica');
      let n=0;
      for(const r of rows){
        const marked=r.matches('.selected,.picked,.on,.flash,:hover');
        for(const c of r.children){
          const cs=getComputedStyle(c),line=['Top','Bottom'].some(s=>parseFloat(cs[`border${s}Width`])>0&&!transparent(cs[`border${s}Color`]));
          if(marked)continue;
          if(line&&n<15){t.fail(`crta u retku koji nije odabran: ${r.closest('table').className} · ${c.textContent.trim().slice(0,30)}`);n++;}
          else t.ok(true);
        }
        if(r.matches('.selected,.picked')){const c=r.children[1]||r.children[0];t.ok(!transparent(getComputedStyle(c).borderTopColor),'odabrani red ima crtu');}
      }
    }),
    T('Izbornici sa stavkama s opisom: širina 300–360 px, opis najviše u dva reda',async t=>{
      const v=await at();if(!v)return;const ms=qa('.menu-desc',v).filter(m=>m.querySelector('button .sub')&&!m.closest('[hidden]'));if(!ms.length)return t.skip('nema takvih izbornika');
      for(const m of ms){
        const was=m.classList.contains('open');m.classList.add('open');await frame();
        const w=m.getBoundingClientRect().width;t.ok(w>=299.5&&w<=Math.min(360,innerWidth-16)+0.5,`#${m.id}: širina ${Math.round(w)} px`);
        qa('button .sub',m).forEach(s=>{const lh=parseFloat(getComputedStyle(s).lineHeight)||17;t.ok(s.getBoundingClientRect().height<=lh*2+2,`#${m.id}: opis "${s.textContent.trim()}" u više od dva reda`);});
        qa('button > i',m).forEach(i=>t.near(i.getBoundingClientRect().width,20,1,`#${m.id}: širina ikone`));
        if(!was)m.classList.remove('open');
      }
    }),
    T('Ciljevi za klik najmanje 24 × 24 px',async t=>{
      const v=await at();if(!v)return;
      // Table checkboxes (rows and "select all" in the header) are 18 px with spacing (allowed by WCAG 2.5.8); inline link
      // buttons inside text are exempt. The measured target is the label for a labelled checkbox or radio, and the
      // positioned ancestor for a button stretched over it with ::after (account card)
      const els=qa('button,[role=button],[role=tab],[role=menuitem],select,input[type=checkbox],input[type=radio]',v).filter(isShown)
        .filter(e=>!e.closest('td.c-sel,th.c-sel,.stmt-table td:first-child')&&!(e.classList.contains('linkbtn')&&e.closest('p,li,.sub,.stinfo')));
      const target=e=>{
        if(e.matches('input')&&e.labels&&e.labels[0])return e.labels[0];
        const a=getComputedStyle(e,'::after');return a.content!=='none'&&a.position==='absolute'&&e.offsetParent?e.offsetParent:e;
      };
      let n=0;
      els.forEach(e=>{const r=target(e).getBoundingClientRect();if((r.width<23.5||r.height<23.5)&&n<15){n++;t.fail(`${Math.round(r.width)}×${Math.round(r.height)} px: ${e.outerHTML.slice(0,80)}`);}else t.ok(true);});
    }),
    T('Kontrast teksta (4,5:1, velik tekst 3:1)',async t=>{
      const v=await at();if(!v)return;
      const els=qa('*',v).filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())).filter(isShown).slice(0,500);
      let n=0;
      for(const e of els){
        if(e.closest('[aria-disabled=true],:disabled,.soon,[hidden],.sg-tok'))continue;
        let op=1;for(let x=e;x&&x!==document.body;x=x.parentElement)op*=+getComputedStyle(x).opacity;if(op<1)continue;
        const cs=getComputedStyle(e),fg=rgba(cs.color),bg=bgOf(e);if(!fg||!bg)continue;
        const size=parseFloat(cs.fontSize),bold=+cs.fontWeight>=700,large=size>=24||(bold&&size>=18.66);
        const r=ratio(fg.a<1?over(fg,bg):fg,bg),min=large?3:4.5;
        if(r<min-0.01&&n<15){n++;t.fail(`${r.toFixed(2)}:1 < ${min}:1 · „${e.textContent.trim().slice(0,40)}”`);}else t.ok(true);
      }
    })
  ];
}
const TOKEN_TESTS=[
  T('Svaki token boje postoji u svijetloj i tamnoj temi',async t=>{
    const h=document.documentElement,was=h.dataset.theme,get=()=>COLOR_TOKENS.map(k=>getComputedStyle(h).getPropertyValue(k).trim());
    h.dataset.theme='light';await frame();const light=get();h.dataset.theme='dark';await frame();const dark=get();h.dataset.theme=was;await frame();
    COLOR_TOKENS.forEach((k,i)=>{t.ok(light[i],`${k} nije definiran (svijetla)`);t.ok(dark[i],`${k} nije definiran (tamna)`);});
    t.ok(COLOR_TOKENS.some((k,i)=>light[i]!==dark[i]),'tamna tema mijenja boje');
  }),
  T('Bedževi statusa i iznosi koriste tokene',async t=>{
    const box=document.createElement('div');box.innerHTML='<span class="badge b-ok">a</span><span class="badge b-rej">b</span><span class="badge b-pend">c</span><span class="neg">d</span><span class="amt in">e</span>';
    document.body.appendChild(box);
    const c=s=>getComputedStyle(box.querySelector(s)).color;
    t.eq(c('.b-ok'),tokenColor('--ok'),'b-ok');t.eq(c('.b-rej'),tokenColor('--danger'),'b-rej');t.eq(c('.b-pend'),tokenColor('--warn'),'b-pend');t.eq(c('.neg'),tokenColor('--danger'),'.neg');t.eq(c('.amt.in'),tokenColor('--ok'),'.amt.in');
    box.remove();
  }),
  T('Kontrast tokena teksta na pozadini (obje teme)',async t=>{
    const h=document.documentElement,was=h.dataset.theme;
    for(const th of ['light','dark']){
      h.dataset.theme=th;await frame();
      const c=k=>rgba(tokenColor(k));
      [['--text','--surface',4.5],['--text-2','--surface',4.5],['--text-3','--surface',4.5],['--text-3','--surface-2',4.5],['--on-brand','--brand',4.5],['--ok','--ok-bg',4.5],['--danger','--danger-bg',4.5],['--warn','--warn-bg',4.5],['--border-2','--surface',3]]
        .forEach(([f,b,min])=>{const r=ratio(c(f),c(b));t.ok(r>=min-0.01,`${th}: ${f} na ${b} = ${r.toFixed(2)}:1 (najmanje ${min}:1)`);});
    }
    h.dataset.theme=was;await frame();
  })
];
// Same screens as the screen tests (no Dev section)
const VIS_ROUTES=()=>SCREEN_ROUTES.map(([h,l])=>[h,l,h]);
export function visualSuites(onlyHash,themes){
  const ths=themes&&themes.length?themes:[null];
  return ths.flatMap(th=>VIS_ROUTES().filter(([,,base])=>!onlyHash||base===onlyHash).map(([h,l])=>({id:`vis-${th||'cur'}-${h}`,group:'vizual',name:`Vizual: ${l}${th?` (${th==='dark'?'tamna':'svijetla'} tema)`:''}`,route:h,tests:routeTests(h,th)})))
    .concat(onlyHash?[]:[{id:'vis-tokens',group:'vizual',name:'Vizual: tokeni i boje',tests:TOKEN_TESTS}]);
}
