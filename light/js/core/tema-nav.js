/* Light copy of ../js/core/tema-nav.js in the advanced version: the prompt names the Light files. */
/* Navigation draft for the theme editor: order, labels and icons of the existing rail items (SHELL_NAV in js/ui/shell.js).
   Items are never added or removed and ids, href, badges and groups stay; top-level items (a group counts as one) are
   ordered among themselves and sub-items within their group. No DOM: the base comes from the caller (navFrom(SHELL_NAV)). */
// Icons offered in the picker (Tabler Icons webfont 3.x); an import may use only these or the item's original icon
export const NAV_ICONS=['layout-dashboard','home','wallet','building-bank','list-details','list','file-text','file-invoice','receipt','report-money',
  'send','transfer','arrows-right-left','signature','writing','list-check','checklist','file-import','file-upload','template','bookmark','star',
  'message-2','messages','mail','inbox','credit-card','pig-money','moneybag','coin-euro','currency-euro','cash','cash-banknote','arrows-exchange',
  'chart-bar','chart-pie','calendar','clock','bell','user','users','briefcase','settings','shield-check','lock','help-circle','info-circle','folder'];
export const NAV_LABEL_MAX=40;
const clone=n=>JSON.parse(JSON.stringify(n));
// Normalised structure: [{id, l, i} | {gid, l, items:[{id, l, i}]}]
export const navFrom=shell=>shell.map(n=>n.group?{gid:n.gid,l:n.group,items:n.items.map(x=>({id:x.id,l:x.l,i:x.i}))}:{id:n.id,l:n.l,i:n.i});
export const navKey=n=>n.gid||n.id;
// Every item (groups included) by key, with its parent group
export function navIndex(nav){
  const m={};nav.forEach(n=>{m[navKey(n)]={n,parent:null};(n.items||[]).forEach(x=>{m[x.id]={n:x,parent:n.gid};});});return m;
}
// Moves an item to a new position among its siblings (top level or the same group); returns a new structure
export function navMove(nav,key,to){
  const v=clone(nav),ix=navIndex(v)[key];if(!ix)return v;
  const list=ix.parent?v.find(n=>n.gid===ix.parent).items:v,from=list.findIndex(n=>navKey(n)===key);
  const t=Math.max(0,Math.min(list.length-1,to));if(from<0||from===t)return v;
  list.splice(t,0,list.splice(from,1)[0]);return v;
}
export function navSet(nav,key,field,val){const v=clone(nav),ix=navIndex(v)[key];if(ix)ix.n[field]=val;return v;}
// Changes against the base: order of the top level and of each group, labels, icons
export function navDiff(base,nav){
  if(!base||!nav)return[];
  const out=[],b=navIndex(base),n=navIndex(nav),names=l=>l.map(x=>x.l);
  const ord=(bl,nl,scope)=>{if(bl.map(navKey).join()!==nl.map(navKey).join())out.push({type:'order',scope,from:names(bl),to:names(nl)});};
  ord(base,nav,null);
  base.filter(g=>g.gid).forEach(g=>{const ng=nav.find(x=>x.gid===g.gid);if(ng)ord(g.items,ng.items,g.gid);});
  Object.keys(b).forEach(k=>{
    const x=b[k].n,y=n[k]&&n[k].n;if(!y)return;
    if(x.l!==y.l)out.push({type:'label',key:k,group:!!x.gid,from:x.l,to:y.l});
    if(!x.gid&&x.i!==y.i)out.push({type:'icon',key:k,label:y.l,from:x.i,to:y.i});
  });
  return out;
}
// Import: the same items (no new, missing or moved between groups), labels 1–40 characters, icons from NAV_ICONS or the original.
// Returns {nav, errors, warnings}; nav is null when there are errors
export function validateNav(src,base){
  const errors=[],warnings=[];
  if(!Array.isArray(src))return{nav:null,errors:['Navigacija ("nav") mora biti popis stavki.'],warnings};
  const b=navIndex(base),seen=new Set(),out=[];
  const item=(x,parent)=>{
    if(!x||typeof x!=='object'){errors.push('Navigacija: stavka nije objekt.');return null;}
    const k=x.gid||x.id,ref=b[k];
    if(!ref){errors.push(`Navigacija: nepoznata stavka „${String(k||'—').slice(0,30)}”; stavke se ne dodaju.`);return null;}
    if(seen.has(k)){errors.push(`Navigacija: stavka ${k} je navedena dvaput.`);return null;}
    seen.add(k);
    if(ref.parent!==parent){errors.push(`Navigacija: stavka ${k} ne smije mijenjati grupu.`);return null;}
    const l=String(x.l==null?'':x.l).trim();
    if(!l||l.length>NAV_LABEL_MAX){errors.push(`Navigacija: naziv stavke ${k} mora imati od 1 do ${NAV_LABEL_MAX} znakova.`);return null;}
    if(ref.n.gid){
      const items=Array.isArray(x.items)?x.items.map(y=>item(y,k)).filter(Boolean):[];
      return{gid:k,l,items};
    }
    const i=String(x.i||'');
    if(i!==ref.n.i&&!NAV_ICONS.includes(i)){errors.push(`Navigacija: ikona „${i.slice(0,30)}” stavke ${k} nije na popisu ikona.`);return null;}
    return{id:k,l,i};
  };
  src.forEach(x=>{const r=item(x,null);if(r)out.push(r);});
  const missing=Object.keys(b).filter(k=>!seen.has(k));
  if(missing.length)errors.push(`Navigacija: nedostaju stavke ${missing.join(', ')}; stavke se ne uklanjaju.`);
  return{nav:errors.length?null:out,errors,warnings};
}
// Prompt lines for js/ui/shell.js (SHELL_NAV) and the places that repeat the labels
export function navPrompt(base,diff){
  if(!diff.length)return[];
  const gl=g=>(base.find(n=>n.gid===g)||{}).l||g,lines=['Navigacija (SHELL_NAV u light/js/ui/shell.js): mijenjaj samo redoslijed i ikonu (i, Tabler Icons) postojećih stavki, a nazive u rječnicima light/locales/hr.json i light/locales/en.json (ključ nav.<id>, za grupu nav.<gid>; novi naziv upiši u jezik u kojem je uređen i prevedi ga u drugi); id, href, badge i gid ostaju, stavke se ne dodaju ni ne uklanjaju.'];
  diff.filter(d=>d.type==='order').forEach(d=>lines.push(`Redoslijed ${d.scope?`u grupi ${gl(d.scope)}`:'glavnih stavki'}: ${d.to.join(', ')} (bilo: ${d.from.join(', ')}).`));
  const lab=diff.filter(d=>d.type==='label'),ic=diff.filter(d=>d.type==='icon');
  if(lab.length)lines.push(`Nazivi: ${lab.map(d=>`${d.group?'grupa ':''}${d.key} „${d.from}” → „${d.to}”`).join('; ')}.`);
  if(ic.length)lines.push(`Ikone: ${ic.map(d=>`${d.key} (${d.label}) ${d.from} → ${d.to}`).join('; ')}.`);
  if(lab.length)lines.push('Uz promjenu naziva uskladi naslov ekrana (h1 u index.html, TITLES u js/router.js, document.title), testove ekrana (light/js/dev/testovi-ekrani.js, A11Y_ROUTES u light/js/dev/axe-provjera.js) i light/docs/scope.md.');
  if(diff.some(d=>d.type==='order'))lines.push('Uz promjenu redoslijeda ažuriraj light/docs/scope.md (Navigacija).');
  return lines;
}
