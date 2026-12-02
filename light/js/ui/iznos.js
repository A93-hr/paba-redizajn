/* Light copy of ../js/ui/iznos.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
/* Money amount fields typed right to left, as in banking apps: digits fill from the cents ("1" → 0,01, "1234" → 12,34),
   decimal comma and a dot for thousands ("1.234,56"). Backspace removes the last digit, pasting "1.234,56" or "1234.56"
   keeps the amount, and the caret stays at the end. data-dec on the field sets the decimals (0 for JPY and HUF).
   Setting .value from code (templates, "Novi iz postojećeg", Mjenjačnica) is formatted the same way; text that is not
   an amount stays as it is (e.g. an invalid amount read from a payment slip). Every input.amtin is enhanced on load. */
import {parseAmt} from '../core/nalog.js';
const NATIVE=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
const MAX_DIGITS=13;
const fmts={};
const fmt=(n,d)=>(fmts[d]||(fmts[d]=new Intl.NumberFormat('hr-HR',{minimumFractionDigits:d,maximumFractionDigits:d}))).format(n);
const decOf=inp=>inp.dataset.dec===undefined?2:+inp.dataset.dec;
const fromDigits=(digits,d)=>digits?fmt(+digits/10**d,d):'';
const fromAmount=(n,d)=>fmt(Math.round(n*10**d)/10**d,d);
const toEnd=inp=>{try{const l=NATIVE.get.call(inp).length;inp.setSelectionRange(l,l);}catch(e){}};
export function moneyInput(inp){
  if(inp.dataset.money)return;inp.dataset.money='1';
  inp.setAttribute('inputmode','numeric');
  Object.defineProperty(inp,'value',{configurable:true,get(){return NATIVE.get.call(inp);},set(v){
    const s=String(v??'').trim();if(!s){NATIVE.set.call(inp,'');return;}
    const n=parseAmt(s);NATIVE.set.call(inp,isFinite(n)?fromAmount(n,decOf(inp)):s);
  }});
  // Paste keeps the amount instead of reading its digits as cents
  inp.addEventListener('beforeinput',e=>{
    if(e.inputType!=='insertFromPaste'&&e.inputType!=='insertFromDrop')return;
    const t=(e.dataTransfer&&e.dataTransfer.getData('text'))||e.data||'',n=parseAmt(t);
    if(!isFinite(n))return;
    e.preventDefault();NATIVE.set.call(inp,fromAmount(Math.abs(n),decOf(inp)));toEnd(inp);
    inp.dispatchEvent(new Event('input',{bubbles:true}));
  });
  // Capture phase: the field is reformatted before the screen's own input listeners read it
  inp.addEventListener('input',()=>{
    const digits=NATIVE.get.call(inp).replace(/\D/g,'').replace(/^0+/,'').slice(0,MAX_DIGITS);
    NATIVE.set.call(inp,fromDigits(digits,decOf(inp)));toEnd(inp);
  },true);
  ['focus','click','keyup'].forEach(ev=>inp.addEventListener(ev,()=>{if(inp.selectionStart===inp.selectionEnd)toEnd(inp);}));
}
// Changes the decimals of a field (Mjenjačnica: currency without minor units) and reformats its amount
export function setMoneyDec(inp,dec){
  if(decOf(inp)===dec)return;
  const n=parseAmt(inp.value);inp.dataset.dec=dec;if(inp.value&&isFinite(n))inp.value=n;
}
document.querySelectorAll('input.amtin').forEach(moneyInput);
