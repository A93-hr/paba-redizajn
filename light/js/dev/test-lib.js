/* Light copy of ../js/dev/test-lib.js in the advanced version. */
/* Small in-browser test runner for Dev → Testovi. A suite is {id, group, name, tests:[{name, fn}]}; fn(t) may be async and uses
   soft assertions (t.ok, t.eq, t.near, t.fail): every failed assertion is recorded and the test goes on, so one run lists all
   differences. Uncaught errors and rejected promises during a test are recorded as failures of that test. */
import {TODAY} from '../core/util.js';
export const wait=ms=>new Promise(r=>setTimeout(r,ms));
export const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
// Navigates to a route and waits until the router has shown it (hashchange is synchronous; screens may render a frame later)
export async function go(hash,ms){
  if(location.hash===hash){await frame();return;}
  location.hash=hash;await wait(ms||250);await frame();
}
export const shownView=()=>[...document.querySelectorAll('.content')].filter(v=>!v.hidden);
// Visible on screen: rendered, not hidden by an ancestor, not fully transparent
export function isShown(el){
  if(!el||!el.isConnected||el.closest('[hidden]'))return false;
  const r=el.getBoundingClientRect();if(!r.width&&!r.height)return false;
  for(let e=el;e&&e!==document.body;e=e.parentElement){const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0)return false;}
  return true;
}
export const fmt=v=>typeof v==='string'?`„${v}”`:JSON.stringify(v);
function tester(rec){
  const add=m=>{if(rec.fails.length<30)rec.fails.push(m);else if(rec.fails.length===30)rec.fails.push('… i još grešaka');rec.n++;};
  return{
    ok(c,msg){rec.checks++;if(!c)add(msg||'Uvjet nije ispunjen.');return !!c;},
    eq(a,b,msg){rec.checks++;const same=JSON.stringify(a)===JSON.stringify(b);if(!same)add(`${msg?msg+': ':''}očekivano ${fmt(b)}, dobiveno ${fmt(a)}`);return same;},
    near(a,b,eps,msg){rec.checks++;const c=Math.abs(a-b)<=eps;if(!c)add(`${msg?msg+': ':''}očekivano ${b} ± ${eps}, dobiveno ${a}`);return c;},
    fail(msg){rec.checks++;add(msg);},
    skip(msg){rec.skip=msg||'Preskočeno.';}
  };
}
// Runs the suites in order; onStep(text, done, total) reports progress; stop() returns true to stop early
export async function runSuites(suites,{onStep,stop}={}){
  const total=suites.reduce((s,x)=>s+x.tests.length,0),out=[];let done=0,cur=null;
  const onErr=e=>{if(cur)cur.fails.push('Neuhvaćena greška: '+((e.error&&e.error.message)||e.message||e.reason||e));};
  const onRej=e=>{if(cur)cur.fails.push('Odbijeni promise: '+((e.reason&&e.reason.message)||e.reason));};
  addEventListener('error',onErr);addEventListener('unhandledrejection',onRej);
  try{
    for(const s of suites){
      const res={id:s.id,group:s.group,name:s.name,tests:[]};out.push(res);
      for(const tc of s.tests){
        if(stop&&stop())return{results:out,stopped:true,ts:new Date().toISOString(),today:TODAY};
        if(onStep)onStep(`${s.name}: ${tc.name}`,done,total);
        const rec={name:tc.name,fails:[],checks:0,n:0,skip:null},t0=performance.now();cur=rec;
        try{await tc.fn(tester(rec));}catch(e){rec.fails.push('Iznimka: '+(e&&e.message||e));}
        await wait(0);cur=null;
        rec.ms=Math.round(performance.now()-t0);rec.ok=!rec.fails.length;
        res.tests.push(rec);done++;
      }
    }
  }finally{removeEventListener('error',onErr);removeEventListener('unhandledrejection',onRej);cur=null;}
  return{results:out,stopped:false,ts:new Date().toISOString(),today:TODAY};
}
