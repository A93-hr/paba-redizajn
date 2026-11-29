/* HUB-3 2D barcode (HUB 3A, specification v6): parser, validator, text generator and PDF417 drawing.
   Decoding: ZXing (@zxing/library), generating: bwip-js, PDF files: pdf.js. Libraries load only when needed. */
import {ibanOk} from '../core/nalog.js';
import {nf,plural,r2} from '../core/util.js';
import {W,newDoc} from './docs.js';

/* ---- Libraries (CDN, lazy loading) ---- */
export const HUB3_LIBS={
  zxing:{n:'ZXing (čitanje barkoda)',src:'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js',ok:()=>window.ZXing},
  bwip:{n:'bwip-js (crtanje barkoda)',src:'https://cdn.jsdelivr.net/npm/bwip-js@4.5.1/dist/bwip-js-min.js',ok:()=>window.bwipjs},
  pdf:{n:'pdf.js (čitanje PDF-a)',src:'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',ok:()=>window.pdfjsLib,
    init:()=>{window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';}}
};
export const hub3LibP={};
export function hub3Lib(k){
  const L=HUB3_LIBS[k];
  if(L.ok())return Promise.resolve();
  if(!hub3LibP[k])hub3LibP[k]=new Promise((res,rej)=>{
    const s=document.createElement('script');s.src=L.src;s.async=true;
    s.onload=()=>{if(!L.ok()){delete hub3LibP[k];return rej(new Error(`${L.n} nije učitan.`));}if(L.init)L.init();res();};
    s.onerror=()=>{delete hub3LibP[k];s.remove();rej(new Error(`${L.n} nije učitan (provjerite internetsku vezu).`));};
    document.head.appendChild(s);
  });
  return hub3LibP[k];
}

/* ---- Barcode fields: order and maximum length in characters ---- */
export const HUB3_HDR='HRVHUB30';
export const HUB3_FIELDS=[
  {k:'hdr',l:'Zaglavlje',max:8},
  {k:'ccy',l:'Valuta',max:3},
  {k:'amt',l:'Iznos',max:15},
  {k:'payerName',l:'Platitelj (naziv ili ime i prezime)',max:30},
  {k:'payerStreet',l:'Adresa platitelja (ulica i broj)',max:27},
  {k:'payerTown',l:'Adresa platitelja (poštanski broj i mjesto)',max:27},
  {k:'payeeName',l:'Primatelj (naziv)',max:25},
  {k:'payeeStreet',l:'Adresa primatelja (ulica i broj)',max:25},
  {k:'payeeTown',l:'Adresa primatelja (poštanski broj i mjesto)',max:27},
  {k:'iban',l:'IBAN primatelja',max:21},
  {k:'model',l:'Model',max:4},
  {k:'ref',l:'Poziv na broj primatelja',max:22},
  {k:'purp',l:'Šifra namjene',max:4},
  {k:'desc',l:'Opis plaćanja',max:35}];
export const HUB3_NO=Object.fromEntries(HUB3_FIELDS.map((f,i)=>[f.k,i+1]));
export const HUB3_MAX=Object.fromEntries(HUB3_FIELDS.map(f=>[f.k,f.max]));
// Digits, the 27 letters of the Croatian alphabet (DŽ, LJ, NJ as two characters), Q W X Y, space and , . : - + ? ' / ( )
export const HUB3_OK=/^[0-9A-Za-zČčĆćĐđŠšŽž ,.:\-+?'/()]$/u;
export const hub3Len=s=>[...String(s)].length;
export const hub3BadChars=s=>[...new Set([...String(s)].filter(c=>!HUB3_OK.test(c)))];
export const hub3Cut=(s,n)=>[...String(s)].slice(0,n).join('');
export const hub3Cents=eur=>String(Math.round(eur*100)).padStart(15,'0');
export const hub3Eur=amt=>/^\d{15}$/.test(amt)?r2(parseInt(amt,10)/100):NaN;

/* ---- Code page: decoders often return UTF-8 bytes as ISO-8859-1 or Windows-1252 ("Å½" instead of "Ž") ---- */
export const CP1252_REV={0x20AC:0x80,0x201A:0x82,0x0192:0x83,0x201E:0x84,0x2026:0x85,0x2020:0x86,0x2021:0x87,0x02C6:0x88,0x2030:0x89,0x0160:0x8A,0x2039:0x8B,0x0152:0x8C,0x017D:0x8E,
  0x2018:0x91,0x2019:0x92,0x201C:0x93,0x201D:0x94,0x2022:0x95,0x2013:0x96,0x2014:0x97,0x02DC:0x98,0x2122:0x99,0x0161:0x9A,0x203A:0x9B,0x0153:0x9C,0x017E:0x9E,0x0178:0x9F};
export function hub3FixCharset(s){
  if(!/[\u0080-ÿ]/.test(s))return s;
  const bytes=[];
  for(const ch of s){
    const c=ch.codePointAt(0);
    if(c<=0xFF)bytes.push(c);else if(CP1252_REV[c]!==undefined)bytes.push(CP1252_REV[c]);else return s;
  }
  // fatal: if the bytes are not valid UTF-8, the text was already decoded correctly
  try{return new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(bytes));}catch(e){return s;}
}

/* ---- Parser ---- */
// Returns {ok, notHub3, msgErr, f}; f are the fields as text from the barcode (without padding)
export function hub3Parse(raw){
  let s=hub3FixCharset(String(raw??'')).replace(/\r\n?/g,'\n').normalize('NFC');
  if(s.endsWith('\n'))s=s.slice(0,-1);
  const parts=s.split('\n');
  if(parts[0]!==HUB3_HDR)return{ok:false,notHub3:true,head:parts[0].slice(0,20)};
  const f={};HUB3_FIELDS.forEach((d,i)=>f[d.k]=parts[i]??'');
  const msgErr=parts.length<14?`Barkod ima ${parts.length} ${plural(parts.length,'polje','polja','polja')} umjesto 14; nedostajuća polja su prazna.`
    :parts.length>14?`Barkod ima ${parts.length} polja umjesto 14; višak je zanemaren.`:'';
  return{ok:true,f,msgErr};
}

/* ---- Validator ---- */
// ISO 11649: RF + 2 check digits + up to 21 characters, mod 97 = 1
export function rfOk(s){
  if(!/^RF\d{2}[A-Z0-9]{1,21}$/.test(s))return false;
  let m=0;for(const ch of s.slice(4)+s.slice(0,4)){const v=/\d/.test(ch)?+ch:ch.charCodeAt(0)-55;m=(m*(v>9?100:10)+v)%97;}
  return m===1;
}
// Format errors per field (description with the field number from the specification)
export function hub3Check(f){
  const e={},P=k=>` (polje ${HUB3_NO[k]})`;
  const text=k=>{
    const v=f[k]||'',n=hub3Len(v),bad=hub3BadChars(v);
    if(bad.length)return e[k]=`Nedozvoljeni znakovi: ${bad.map(c=>c===' '?'razmak':`„${c}”`).join(', ')}${P(k)}.`;
    if(n>HUB3_MAX[k])return e[k]=`Najviše ${HUB3_MAX[k]} znakova, upisano ${n}${P(k)}.`;
  };
  if(f.hdr!==HUB3_HDR)e.hdr=`Zaglavlje mora biti ${HUB3_HDR}${P('hdr')}.`;
  if(f.ccy!=='EUR')e.ccy=`Valuta mora biti EUR${P('ccy')}.`;
  if(!/^\d{15}$/.test(f.amt||''))e.amt=`Iznos mora imati točno 15 znamenki (eurocenti s vodećim nulama)${P('amt')}.`;
  ['payerName','payerStreet','payerTown','payeeName','payeeStreet','payeeTown','desc'].forEach(text);
  const iban=f.iban||'';
  if(iban&&!(/^HR\d{19}$/.test(iban)&&ibanOk(iban)))e.iban=`IBAN nije ispravan: HR, 2 kontrolne znamenke i 17 znamenki, kontrolni broj mod 97${P('iban')}.`;
  const model=f.model||'',ref=f.ref||'';
  if(model&&!/^HR\d{2}$/.test(model))e.model=`Model je HR i dvije znamenke (npr. HR00, HR01, HR99)${P('model')}.`;
  else if(!model&&ref)e.model=`Uz poziv na broj upišite model${P('model')}.`;
  if(ref){
    if(hub3Len(ref)>22)e.ref=`Najviše 22 znaka, upisano ${hub3Len(ref)}${P('ref')}.`;
    else if(/^RF/.test(ref)){if(!rfOk(ref))e.ref=`RF referenca nije ispravna (ISO 11649, kontrolni broj)${P('ref')}.`;}
    else if(!/^\d+(-\d+)*$/.test(ref))e.ref=`Poziv na broj su znamenke u grupama odvojenim crticom (npr. 7269-68499637766-00019)${P('ref')}.`;
  }
  const purp=f.purp||'';
  if(purp&&!/^[A-Z]{4}$/.test(purp))e.purp=`Šifra namjene su 4 velika slova (npr. COST)${P('purp')}.`;
  return e;
}

/* ---- Generator teksta ---- */
// raw: fields are encoded as they are (intentional errors); otherwise overlong fields are cut with a warning
export function hub3Build(f,raw){
  const warns=[],out={};
  HUB3_FIELDS.forEach(d=>{
    let v=String(f[d.k]??'');
    if(!raw&&d.k!=='amt'&&hub3Len(v)>d.max){warns.push(`${d.l}: skraćeno na ${d.max} znakova${d.k==='iban'||d.k==='model'?'':` („${hub3Cut(v,d.max)}”)`}.`);v=hub3Cut(v,d.max);}
    out[d.k]=v;
  });
  return{text:HUB3_FIELDS.map(d=>out[d.k]).join('\n'),f:out,warns};
}
export const hub3Show=text=>String(text).split('\n').join('↵\n');

/* ---- PDF417: byte compaction, error correction level 4, 9 columns, module ratio 3:1 ---- */
export function hub3Codewords(text){
  const b=new TextEncoder().encode(text),cw=[b.length%6===0?924:901];
  let i=0;
  for(;i+6<=b.length;i+=6){
    let v=0n;for(let j=0;j<6;j++)v=v*256n+BigInt(b[i+j]);
    const g=[];for(let j=0;j<5;j++){g.unshift(Number(v%900n));v/=900n;}
    cw.push(...g);
  }
  for(;i<b.length;i++)cw.push(b[i]);
  return cw;
}
export const hub3Latin1=text=>{const b=new TextEncoder().encode(text);let s='';b.forEach(x=>s+=String.fromCharCode(x));return s;};
export const PDF417_BASE={bcid:'pdf417',columns:9,eclevel:4,rowmult:3};
// Ways of passing data to bwip-js; the first one that passes the read-back check is remembered
export const HUB3_MODES=[
  t=>Object.assign({text:hub3Codewords(t).map(c=>'^'+String(c).padStart(3,'0')).join(''),raw:true},PDF417_BASE),
  t=>Object.assign({text:hub3Latin1(t),binarytext:true},PDF417_BASE),
  t=>Object.assign({text:t},PDF417_BASE)];
export let hub3Mode=null;
export const PDF417_W=17*(9+4)+1; // symbol width in modules without the quiet zone (start, left and right indicator, 9 columns, stop)
// Draws the symbol with a module of px pixels and a quiet zone of quiet modules; returns {canvas, rows, mmW, mmH, verified}.
// verified: true/false from the read-back check (ZXing), null if the reader is unavailable
export async function hub3Draw(text,px,quiet){
  await hub3Lib('bwip');
  const zx=await hub3Lib('zxing').then(()=>true,()=>false);
  const order=hub3Mode!=null?[hub3Mode].concat([0,1,2].filter(i=>i!==hub3Mode)):[0,1,2];
  let first=null,lastErr=null;
  for(const m of order){
    let bc;
    try{bc=hub3Compose(text,m,2,4,null);}catch(e){lastErr=e;continue;}
    if(first==null)first=m;
    if(!zx)break;
    const got=hub3DecodeCanvas(bc.canvas,false);
    if(got!=null&&hub3FixCharset(got).replace(/\r\n?/g,'\n')===text){hub3Mode=m;return hub3Compose(text,m,px,quiet,true);}
  }
  if(first==null)throw new Error('Barkod nije nacrtan: '+(lastErr&&lastErr.message||lastErr));
  return hub3Compose(text,first,px,quiet,zx?false:null);
}
export function hub3Compose(text,m,px,quiet,verified){
  const src=document.createElement('canvas');
  window.bwipjs.toCanvas(src,Object.assign({scale:1},HUB3_MODES[m](text)));
  const mod=src.width/PDF417_W,hMod=Math.round(src.height/mod);
  const out=document.createElement('canvas');
  out.width=(PDF417_W+2*quiet)*px;out.height=(hMod+2*quiet)*px;
  const g=out.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,out.width,out.height);g.imageSmoothingEnabled=false;
  g.drawImage(src,quiet*px,quiet*px,PDF417_W*px,hMod*px);
  const mm=0.254;
  return{canvas:out,rows:Math.round(hMod/3),mmW:(PDF417_W+2*quiet)*mm,mmH:(hMod+2*quiet)*mm,verified};
}

/* ---- Reading PDF417 from an image ---- */
export function hub3Gray(canvas){
  const g=canvas.getContext('2d',{willReadFrequently:true}),d=g.getImageData(0,0,canvas.width,canvas.height).data,l=new Uint8ClampedArray(canvas.width*canvas.height);
  for(let i=0,j=0;i<d.length;i+=4,j++)l[j]=d[i+3]<128?255:(d[i]*299+d[i+1]*587+d[i+2]*114)/1000;
  return l;
}
// Returns the text of the first PDF417 found or null; rotate also tries the image turned by 90°
export function hub3DecodeCanvas(canvas,rotate){
  const Z=window.ZXing;if(!Z)return null;
  const hints=new Map([[Z.DecodeHintType.TRY_HARDER,true],[Z.DecodeHintType.POSSIBLE_FORMATS,[Z.BarcodeFormat.PDF_417]]]);
  const tryOne=c=>{
    try{
      const src=new Z.RGBLuminanceSource(hub3Gray(c),c.width,c.height);
      return new Z.PDF417Reader().decode(new Z.BinaryBitmap(new Z.HybridBinarizer(src)),hints).getText();
    }catch(e){return null;}
  };
  let r=tryOne(canvas);
  if(r==null&&rotate){
    const c=document.createElement('canvas');c.width=canvas.height;c.height=canvas.width;
    const g=c.getContext('2d');g.translate(c.width,0);g.rotate(Math.PI/2);g.drawImage(canvas,0,0);
    r=tryOne(c);
  }
  return r;
}
// Image into a canvas with a given maximum side length (large images are scaled down, small ones up)
export function hub3Scaled(img,w,h,target){
  const k=target/Math.max(w,h),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
  return c;
}
export async function hub3FromImage(file){
  await hub3Lib('zxing');
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('Slika se ne može otvoriti.'));i.src=url;});
    const w=img.naturalWidth,h=img.naturalHeight,big=Math.max(w,h);
    for(const t of [Math.min(big,2400),1600,3200]){
      if(t>big*2.5)continue;
      const r=hub3DecodeCanvas(hub3Scaled(img,w,h,t),true);if(r!=null)return r;
    }
    return null;
  }finally{URL.revokeObjectURL(url);}
}
export async function hub3FromPdf(file,onPage){
  await Promise.all([hub3Lib('zxing'),hub3Lib('pdf')]);
  const pdf=await window.pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
  for(let p=1;p<=pdf.numPages;p++){
    if(onPage)onPage(p,pdf.numPages);
    const page=await pdf.getPage(p),v1=page.getViewport({scale:1});
    for(const target of [2600,3600]){
      const vp=page.getViewport({scale:target/Math.max(v1.width,v1.height)}),c=document.createElement('canvas');
      c.width=Math.round(vp.width);c.height=Math.round(vp.height);
      const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
      await page.render({canvasContext:g,viewport:vp}).promise;
      const r=hub3DecodeCanvas(c,false);if(r!=null)return r;
    }
  }
  return null;
}

/* ---- PDF uplatnica (pojednostavljeni obrazac HUB 3A) ---- */
export async function hub3SlipPdf(f,file){
  const bc=await hub3Draw(hub3Build(f,true).text,6,2);
  const doc=await newDoc({title:'Uplatnica HUB 3A',subject:'Uplatnica s 2D barkodom',keywords:'uplatnica, HUB-3, PDF417'}),T=s=>W(doc,s),X=10,Y=12,WD=190,H=99;
  const box=(x,y,w,h,label)=>{doc.setDrawColor(120);doc.setLineWidth(.25);doc.rect(x,y,w,h);if(label){doc.setFont(doc.FONT,'normal');doc.setFontSize(6);doc.setTextColor(90);doc.text(T(label),x+1,y-1);}};
  const val=(s,x,y,size,bold,align)=>{doc.setFont(doc.FONT,bold?'bold':'normal');doc.setFontSize(size||9);doc.setTextColor(20);doc.text(T(s||''),x,y,align?{align}:undefined);};
  const eur=hub3Eur(f.amt),amt=isNaN(eur)?f.amt:'='+nf.format(eur);
  doc.setDrawColor(60);doc.setLineWidth(.4);doc.rect(X,Y,WD,H);doc.line(X+150,Y,X+150,Y+H);
  val('NALOG ZA PLAĆANJE',X+146,Y+6,11,true,'right');
  doc.setFont(doc.FONT,'normal');doc.setFontSize(7);doc.setTextColor(90);doc.text(T('HUB 3A'),X+146,Y+10,{align:'right'});
  // Payer and payee
  box(X+3,Y+12,66,20,'PLATITELJ (naziv/ime i adresa)');
  [f.payerName,f.payerStreet,f.payerTown].forEach((s,i)=>val(s,X+5,Y+17+i*5,9));
  box(X+3,Y+38,66,20,'PRIMATELJ (naziv/ime i adresa)');
  [f.payeeName,f.payeeStreet,f.payeeTown].forEach((s,i)=>val(s,X+5,Y+43+i*5,9));
  // Barcode field: 1 mm from the left and top margin, actual width 58 mm
  const bx=X+3,by=Y+62,bw=60,bh=Math.max(28,bc.mmH*(58/bc.mmW)+2);
  box(bx,by,bw,bh);
  doc.addImage(bc.canvas.toDataURL('image/png'),'PNG',bx+1,by+1,58,58*bc.canvas.height/bc.canvas.width);
  // Podaci naloga
  const cx=X+74;
  box(cx,Y+14,16,7,'Valuta');val(f.ccy,cx+2,Y+19,9);
  box(cx+20,Y+14,52,7,'Iznos');val(amt,cx+70,Y+19,10,true,'right');
  box(cx,Y+28,72,7,'IBAN primatelja');val(f.iban,cx+2,Y+33,9);
  box(cx,Y+42,14,7,'Model');val(f.model,cx+2,Y+47,9);
  box(cx+18,Y+42,54,7,'Poziv na broj primatelja');val(f.ref,cx+20,Y+47,9);
  box(cx,Y+56,16,7,'Šifra namjene');val(f.purp,cx+2,Y+61,9);
  box(cx,Y+70,72,12,'Opis plaćanja');doc.setFont(doc.FONT,'normal');doc.setFontSize(9);doc.setTextColor(20);doc.text(doc.splitTextToSize(T(f.desc||''),68),cx+2,Y+75);
  box(cx,Y+88,30,7,'Datum izvršenja');
  // Payer's receipt
  const px=X+153;
  doc.setFont(doc.FONT,'bold');doc.setFontSize(7.5);doc.setTextColor(20);doc.text(T('POTVRDA ZA PLATITELJA'),px,Y+6);
  [['Valuta i iznos',`${f.ccy} ${amt}`],['IBAN primatelja',f.iban],['Model i poziv na broj',`${f.model} ${f.ref}`.trim()],['Opis plaćanja',f.desc]].forEach(([l,v],i)=>{
    doc.setFont(doc.FONT,'normal');doc.setFontSize(5.5);doc.setTextColor(90);doc.text(T(l),px,Y+14+i*12);
    doc.setFontSize(7);doc.setTextColor(20);doc.text(doc.splitTextToSize(T(v||''),33),px,Y+17.5+i*12);
  });
  doc.setFont(doc.FONT,'normal');doc.setFontSize(7);doc.setTextColor(110);
  doc.text(T('Testna uplatnica generirana za demonstraciju. Barkod: HUB-3, PDF417, razina ispravljanja 4, 9 stupaca.'),X,Y+H+6);
  doc.save(file);
  return bc;
}
