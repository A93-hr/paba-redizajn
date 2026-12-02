/* Light copy of ../js/core/tema.js in the advanced version: same light and dark themes; the prompt names light/styles.css and light/js/ui/shell.js. */
/* Theme rules for the theme editor (Stilski vodič → Editor teme): the editable tokens (only the existing ones in styles.css),
   contrast pairs, colour parsing, the JSON format paba-theme/1, import validation, the draft CSS and the prompt for Claude.
   No DOM here: base values come from the caller (read from the loaded styles), so everything is testable. Besides the
   tokens a theme may carry the navigation draft (order, labels and icons; js/core/tema-nav.js) in vals.nav. */
import {navDiff,navPrompt,validateNav} from './tema-nav.js';
export const THEME_SCHEMA='paba-theme/1';
export const THEME_GROUPS=[['Površine',['--bg','--surface','--surface-2']],['Tekst',['--text','--text-2','--text-3']],['Rubovi',['--border','--border-2']],
  ['Brand',['--brand','--brand-hover','--brand-bg','--on-brand']],['Statusi',['--ok','--ok-bg','--warn','--warn-bg','--danger','--danger-bg']],['Fokus i odabir',['--focus','--pick-bg']]];
export const COLOR_TOKENS=THEME_GROUPS.flatMap(g=>g[1]);
// Radius tokens (theme-independent, only in :root): [token, label]
export const RADIUS_TOKENS=[['--radius','Navigacija, banner, okviri'],['--radius-btn','Gumbi'],['--radius-field','Unosna polja']];
export const RADIUS_KEYS=RADIUS_TOKENS.map(r=>r[0]);
export const THEMES=['light','dark'];
export const THEME_LABEL={light:'svijetla',dark:'tamna'};
// Pairs that must stay readable: text 4.5:1, control borders and focus ring 3:1 (docs/accessibility.md)
export const CONTRAST_PAIRS=[['--text','--surface',4.5],['--text','--bg',4.5],['--text-2','--surface',4.5],['--text-2','--bg',4.5],['--text-3','--surface',4.5],['--text-3','--surface-2',4.5],['--text-3','--bg',4.5],
  ['--on-brand','--brand',4.5],['--on-brand','--brand-hover',4.5],['--brand','--surface',4.5],['--brand','--brand-bg',4.5],['--ok','--ok-bg',4.5],['--ok','--surface',4.5],['--warn','--warn-bg',4.5],
  ['--danger','--danger-bg',4.5],['--danger','--surface',4.5],['--text','--pick-bg',4.5],['--border-2','--surface',3],['--focus','--surface',3],['--focus','--bg',3]];

/* ---- Colours ---- */
// Accepts #rgb, #rrggbb and rgb(r, g, b); returns #rrggbb (lowercase) or null
export function normColor(v){
  const s=String(v||'').trim().toLowerCase();
  let m=s.match(/^#([0-9a-f]{3})$/);if(m)return '#'+m[1].split('').map(c=>c+c).join('');
  m=s.match(/^#([0-9a-f]{6})$/);if(m)return s;
  m=s.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/);
  if(m&&m.slice(1).every(x=>+x<=255))return '#'+m.slice(1).map(x=>(+x).toString(16).padStart(2,'0')).join('');
  return null;
}
export const normRadius=v=>{const m=String(v||'').trim().match(/^(\d{1,2})px$/);return m&&+m[1]<=24?`${+m[1]}px`:null;};
const lum=hex=>{const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4));return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2];};
export function contrastRatio(a,b){const x=lum(a),y=lum(b);return Math.round(((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05))*100)/100;}
// Contrast of every pair in both themes; vals: {light:{token:hex}, dark:{...}}
export function checkContrast(vals){
  return THEMES.flatMap(th=>CONTRAST_PAIRS.map(([fg,bg,min])=>{const r=contrastRatio(vals[th][fg],vals[th][bg]);return{theme:th,fg,bg,ratio:r,min,ok:r>=min};}));
}

/* ---- Automatic contrast ---- */
const hexRgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const rgbHex=c=>'#'+c.map(x=>Math.round(Math.max(0,Math.min(255,x))).toString(16).padStart(2,'0')).join('');
function rgbHsl(c){
  const [r,g,b]=c.map(x=>x/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let h=0,s=0;
  if(mx!==mn){const d=mx-mn;s=l>0.5?d/(2-mx-mn):d/(mx+mn);h=(mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4)/6;}
  return[h,s,l];
}
function hslRgb([h,s,l]){
  if(!s)return[l,l,l].map(v=>v*255);
  const q=l<0.5?l*(1+s):l+s-l*s,p=2*l-q,f=t=>{t=(t%1+1)%1;return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p;};
  return[f(h+1/3),f(h),f(h-1/3)].map(v=>v*255);
}
// The smallest change of lightness (hue and saturation kept) that gives the foreground the required ratio on the background
export function fixPair(fg,bg,min){
  const [h,s,l]=rgbHsl(hexRgb(fg)),target=min+0.05;let best=null;
  [-1,1].forEach(dir=>{for(let i=1;i<=100;i++){const nl=l+dir*i/100;if(nl<0||nl>1)break;const c=rgbHex(hslRgb([h,s,nl]));if(contrastRatio(c,bg)>=target){if(!best||i<best.i)best={c,i};break;}}});
  return best?best.c:null;
}
// Fixes every failing pair by changing its foreground token; a few passes, because a fixed token can be the background of another pair.
// Returns {vals, changes:[{theme, token, from, to}], ok}
export function fixContrast(vals,themes){
  const v={light:Object.assign({},vals.light),dark:Object.assign({},vals.dark),shared:Object.assign({},vals.shared)},changes=[];
  for(let pass=0;pass<5;pass++){
    let any=false;
    (themes||THEMES).forEach(th=>CONTRAST_PAIRS.forEach(([fg,bg,min])=>{
      if(contrastRatio(v[th][fg],v[th][bg])>=min)return;
      const c=fixPair(v[th][fg],v[th][bg],min);if(!c||c===v[th][fg])return;
      const prev=changes.find(x=>x.theme===th&&x.token===fg);
      if(prev)prev.to=c;else changes.push({theme:th,token:fg,from:v[th][fg],to:c});
      v[th][fg]=c;any=true;
    }));
    if(!any)break;
  }
  // A change that is not needed in the end (a later fix of another token solved its pair) is undone
  const okTheme=th=>CONTRAST_PAIRS.every(([fg,bg,min])=>contrastRatio(v[th][fg],v[th][bg])>=min);
  for(let i=changes.length-1;i>=0;i--){const c=changes[i];if(!okTheme(c.theme))continue;v[c.theme][c.token]=c.from;if(okTheme(c.theme))changes.splice(i,1);else v[c.theme][c.token]=c.to;}
  return{vals:v,changes,ok:checkContrast(v).every(c=>c.ok)};
}

/* ---- Suggestions ---- */
// Does every contrast pair that uses the token (as text or background) pass in the theme?
const pairsOk=(v,th,k)=>CONTRAST_PAIRS.filter(([fg,bg])=>fg===k||bg===k).every(([fg,bg,min])=>contrastRatio(v[th][fg],v[th][bg])>=min);
// Shades of the token's hue and saturation from dark to light, each marked whether its contrast pairs pass
export function shadesFor(vals,th,k){
  const [h,s,l]=rgbHsl(hexRgb(vals[th][k])),out=[];
  [0.12,0.2,0.28,0.36,0.44,0.52,0.6,0.7,0.8,0.9,0.96].forEach(nl=>{
    const c=rgbHex(hslRgb([h,s,nl]));if(out.some(x=>x.c===c))return;
    const v={light:Object.assign({},vals.light),dark:Object.assign({},vals.dark)};v[th][k]=c;
    out.push({c,current:Math.abs(nl-l)<0.04,ok:pairsOk(v,th,k)});
  });
  return out;
}
// Related shades derived from a base colour: hover a little darker (lighter in the dark theme), background a soft tint
export const RELATED={'--brand':['--brand-hover','--brand-bg'],'--ok':['--ok-bg'],'--warn':['--warn-bg'],'--danger':['--danger-bg']};
export function relatedFor(vals,th,k){
  const rel=RELATED[k];if(!rel)return null;
  const [h,s,l]=rgbHsl(hexRgb(vals[th][k])),dark=th==='dark',v={light:Object.assign({},vals.light),dark:Object.assign({},vals.dark),shared:Object.assign({},vals.shared)};
  const changes=rel.map(t=>{
    const c=t.endsWith('-hover')?rgbHex(hslRgb([h,s,Math.max(0,Math.min(1,l+(dark?0.06:-0.08)))])):rgbHex(hslRgb([h,Math.min(s,dark?0.45:0.6),dark?0.14:0.95]));
    v[th][t]=c;return{theme:th,token:t,from:vals[th][t],to:c};
  }).filter(c=>c.from!==c.to);
  return{changes,vals:v,ok:checkContrast(v).filter(c=>c.theme===th).every(c=>c.ok)};
}

/* ---- Draft and JSON ---- */
// Full values of a draft: base values with the draft's overrides (an older draft kept a single radius)
export function mergeTheme(base,draft){
  const d=draft||{},sh=Object.assign({},d.shared,d.radius&&!(d.shared&&d.shared['--radius'])?{'--radius':d.radius}:{});
  const v={light:Object.assign({},base.light,d.light),dark:Object.assign({},base.dark,d.dark),shared:Object.assign({},base.shared,sh)};
  if(base.nav)v.nav=JSON.parse(JSON.stringify(d.nav&&validateNav(d.nav,base.nav).nav||base.nav));
  return v;
}
// Only the values that differ from the base
export function changedOf(base,vals){
  const ch={light:{},dark:{}};
  THEMES.forEach(th=>COLOR_TOKENS.forEach(k=>{if(vals[th][k]!==base[th][k])ch[th][k]=vals[th][k];}));
  ch.shared={};RADIUS_KEYS.forEach(k=>{if(vals.shared[k]!==base.shared[k])ch.shared[k]=vals.shared[k];});
  if(navDiff(base.nav,vals.nav).length)ch.nav=vals.nav;
  return ch;
}
// CSS of the draft: higher specificity than :root and [data-theme=dark] in styles.css, so the light overrides never leak into dark
export function draftCss(draft){
  if(!draft)return '';
  const decl=o=>Object.entries(o||{}).filter(([k,v])=>COLOR_TOKENS.includes(k)&&normColor(v)).map(([k,v])=>`${k}:${normColor(v)}`).join(';');
  const sh=Object.assign({},draft.shared,draft.radius?{'--radius':draft.radius}:{});
  const l=decl(draft.light),d=decl(draft.dark),r=Object.entries(sh).filter(([k,v])=>RADIUS_KEYS.includes(k)&&normRadius(v)).map(([k,v])=>`${k}:${normRadius(v)}`).join(';');
  return [r?`:root{${r}}`:'',l?`:root:not([data-theme=dark]){${l}}`:'',d?`:root[data-theme=dark]{${d}}`:''].filter(Boolean).join('\n');
}
export function themeJson({base,vals,name,notes,created}){
  const ch=changedOf(base,vals),nd=navDiff(base.nav,vals.nav);
  return Object.assign({schema:THEME_SCHEMA,name:name||'',notes:notes||'',created,tokens:{light:vals.light,dark:vals.dark,shared:vals.shared}},vals.nav?{nav:vals.nav}:{},
    {changed:Object.assign({light:Object.keys(ch.light),dark:Object.keys(ch.dark),shared:Object.keys(ch.shared)},vals.nav?{nav:[...new Set(nd.map(d=>d.type==='order'?`order:${d.scope||'top'}`:d.key))]}:{}),contrast:checkContrast(vals)});
}
// Import: schema, known tokens only, colour values, radius; contrast is recomputed (not trusted from the file).
// Returns {ok, errors, warnings, theme:{name, notes, created, vals}, diff, contrast}
export function validateTheme(obj,base){
  const errors=[],warnings=[];
  if(!obj||typeof obj!=='object'||Array.isArray(obj))return{ok:false,errors:['Datoteka nije JSON objekt teme.'],warnings};
  if(obj.schema!==THEME_SCHEMA)errors.push(`Nepoznata shema „${obj.schema||'—'}”. Očekuje se ${THEME_SCHEMA}.`);
  const t=obj.tokens&&typeof obj.tokens==='object'?obj.tokens:null;
  if(!t)errors.push('Nedostaje dio "tokens".');
  const vals={light:Object.assign({},base.light),dark:Object.assign({},base.dark),shared:Object.assign({},base.shared)};
  if(t)THEMES.forEach(th=>{
    const src=t[th];
    if(!src||typeof src!=='object'){warnings.push(`Nema tokena za ${THEME_LABEL[th]} temu; ostaju postojeći.`);return;}
    Object.entries(src).forEach(([k,v])=>{
      if(!COLOR_TOKENS.includes(k)){warnings.push(`${THEME_LABEL[th]}: nepoznati token ${k} je zanemaren.`);return;}
      const c=normColor(v);if(!c){errors.push(`${THEME_LABEL[th]}: ${k} nema ispravnu boju („${String(v).slice(0,30)}”).`);return;}
      vals[th][k]=c;
    });
    const missing=COLOR_TOKENS.filter(k=>!(k in src));
    if(missing.length)warnings.push(`${THEME_LABEL[th]}: ${missing.length} tokena nije u datoteci; ostaju postojeći (${missing.join(', ')}).`);
  });
  if(t&&t.shared&&typeof t.shared==='object')Object.entries(t.shared).forEach(([k,v])=>{
    if(!RADIUS_KEYS.includes(k)){warnings.push(`Nepoznati zajednički token ${k} je zanemaren.`);return;}
    const r=normRadius(v);if(r)vals.shared[k]=r;else errors.push(`${k} mora biti od 0px do 24px.`);
  });
  // Navigation is optional: without it (or without a base navigation) the current one stays
  if(base.nav){
    vals.nav=JSON.parse(JSON.stringify(base.nav));
    if(obj.nav!==undefined){const n=validateNav(obj.nav,base.nav);errors.push(...n.errors);warnings.push(...n.warnings);if(n.nav)vals.nav=n.nav;}
  }else if(obj.nav!==undefined)warnings.push('Navigacija iz datoteke je zanemarena.');
  const contrast=checkContrast(vals),bad=contrast.filter(c=>!c.ok);
  bad.forEach(c=>errors.push(`Kontrast (${THEME_LABEL[c.theme]}): ${c.fg} na ${c.bg} je ${String(c.ratio).replace('.',',')}:1, treba najmanje ${String(c.min).replace('.',',')}:1.`));
  const diff=themeDiff(base,vals),nav=navDiff(base.nav,vals.nav);
  // Blocked only by contrast: the editor offers the automatic fix
  const contrastOnly=bad.length>0&&errors.length===bad.length;
  return{ok:!errors.length,errors,warnings,diff,navDiff:nav,navBase:base.nav,contrast,contrastOnly,theme:{name:String(obj.name||'').slice(0,80),notes:String(obj.notes||'').slice(0,1000),created:String(obj.created||'').slice(0,40),vals}};
}
// Changed tokens against the default theme: [{theme: light | dark | shared, token, from, to}]
export function themeDiff(base,vals){
  return THEMES.flatMap(th=>COLOR_TOKENS.filter(k=>vals[th][k]!==base[th][k]).map(k=>({theme:th,token:k,from:base[th][k],to:vals[th][k]})))
    .concat(RADIUS_KEYS.filter(k=>vals.shared[k]!==base.shared[k]).map(k=>({theme:'shared',token:k,from:base.shared[k],to:vals.shared[k]})));
}
// Prompt for the current draft (live in the editor); null while there are no changes or a contrast pair fails
export function draftPrompt(base,vals,meta){
  const diff=themeDiff(base,vals),nav=navDiff(base.nav,vals.nav);
  if(!diff.length&&!nav.length||checkContrast(vals).some(c=>!c.ok))return null;
  return themePrompt({diff,navDiff:nav,navBase:base.nav,theme:Object.assign({name:'',notes:'',created:''},meta)});
}
// Prompt for Claude with the exact changes for styles.css (an import without errors or the current draft)
export function themePrompt(res){
  const th=res.theme,date=th.created?th.created.slice(0,10).split('-').reverse().join('.')+'.':'';
  const block=(sel,key)=>{const l=res.diff.filter(d=>d.theme===key);return `${sel}: ${l.length?l.map(d=>`${d.token} ${d.from} → ${d.to}`).join('; '):'bez promjena'}.`;};
  const tokensHit=res.diff.map(d=>d.token).filter(k=>['--text-3','--border-2','--brand'].includes(k));
  const nav=res.navDiff&&res.navDiff.length?navPrompt(res.navBase,res.navDiff):[],tok=res.diff.length||!nav.length;
  const what=[tok?'u light/styles.css promijeni tokene teme':'',nav.length?'u light/js/ui/shell.js promijeni navigaciju':''].filter(Boolean).join(' i ');
  return [`${what[0].toUpperCase()+what.slice(1)} prema temi „${th.name||'bez naziva'}” (${THEME_SCHEMA}${date?', '+date:''}) iz Editora teme (Dev → Stilski vodič → Editor teme).`,
    th.notes?`Napomena uz temu: ${th.notes}`:'',
    tok?block(':root','light'):'',tok?block('[data-theme=dark]','dark'):'',
    res.diff.some(d=>d.theme==='shared')?block(':root (zaobljenja, obje teme)','shared'):'',
    tok?'Mijenjaj samo te vrijednosti u postojećim pravilima :root i [data-theme=dark] u light/styles.css; ne dodaj nove tokene ni boje izvan tokena, ne mijenjaj ostala pravila i ne mijenjaj advanced verziju (styles.css u korijenu).':'',
    tok?'Pravila: tekst najmanje 4,5:1, rubovi kontrola i fokus 3:1 (docs/accessibility.md). Sve provjere kontrasta u Editoru teme su prošle (obje teme).':'',
    tokensHit.length?`Ažuriraj napomenu o kontrastu u light/docs/scope.md, jer se mijenja: ${tokensHit.join(', ')}.`:'',
    ...nav,
    'Ne mijenjaj početne podatke (seed), ne pokreći aplikaciju i ne mijenjaj stanje repozitorija; na kraju navedi promijenjene datoteke i naredbu za commit.',
    `Nakon izmjene reci mi da u Light verziji pokrenem Dev → Testovi (${nav.length?'Ekrani i ':''}Vizual, obje teme) i Dev → Pristupačnost (svi ekrani, obje teme) te da u Editoru teme vratim zadanu temu (nacrt više nije potreban).`].filter(Boolean).join('\n');
}

/* ---- styles.css with the theme's tokens ---- */
// The token rules are the first :root{…} (light colours and radii) and the first [data-theme=dark]{…} in styles.css
const TOKEN_RULES=[[/^:root\{([^}]*)\}/m,'light'],[/^\[data-theme=dark\]\{([^}]*)\}/m,'dark']];
// Token values from a stylesheet text (styles.css or the backup styles_default.css). Returns {vals, errors}
export function cssTokens(css){
  const errors=[],vals={light:{},dark:{},shared:{}};
  TOKEN_RULES.forEach(([re,th])=>{
    const m=String(css||'').match(re);if(!m){errors.push(`Nema pravila ${th==='light'?':root':'[data-theme=dark]'}.`);return;}
    const decl=Object.fromEntries(m[1].split(';').map(d=>d.split(':').map(x=>x.trim())).filter(d=>d[0]&&d[1]));
    COLOR_TOKENS.forEach(k=>{const c=normColor(decl[k]);if(c)vals[th][k]=c;else errors.push(`${THEME_LABEL[th]}: ${k} nedostaje ili nije boja.`);});
    if(th==='light')RADIUS_KEYS.forEach(k=>{const r=normRadius(decl[k]);if(r)vals.shared[k]=r;else errors.push(`${k} nedostaje ili nije od 0px do 24px.`);});
  });
  return{vals,errors};
}
// The stylesheet text with the theme's values in the token rules; every other rule and unchanged values stay byte for byte.
// Returns {css, changed:[{theme, token, from, to}], errors}
export function cssWithTokens(css,vals){
  const cur=cssTokens(css);if(cur.errors.length)return{css:null,changed:[],errors:cur.errors};
  const changed=[];let out=String(css);
  TOKEN_RULES.forEach(([re,th])=>{
    out=out.replace(re,(all,body)=>{
      const keys=th==='light'?COLOR_TOKENS.concat(RADIUS_KEYS):COLOR_TOKENS;
      const nb=body.split(';').map(d=>{
        const i=d.indexOf(':'),k=d.slice(0,i).trim();if(i<0||!keys.includes(k))return d;
        const rad=RADIUS_KEYS.includes(k),to=rad?vals.shared[k]:vals[th][k],from=rad?cur.vals.shared[k]:cur.vals[th][k];
        if(!to||to===from)return d;
        changed.push({theme:rad?'shared':th,token:k,from,to});return `${k}:${to}`;
      }).join(';');
      return all.replace(body,nb);
    });
  });
  return{css:out,changed,errors:[]};
}
