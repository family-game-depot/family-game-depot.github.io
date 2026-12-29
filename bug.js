// Bug reports: a small tab on the right edge, on top of everything. It only shows on phones where the bug reporting code, or the bug list code, was entered (admin.js).
// The sheet's script checks who is sending. A phone that isn't on the list in the sheet can't get a report in, even if it makes the tab show.
// To remove it, delete the bug.js line in build.py's page and rebuild.
{
const css=document.createElement('style');css.textContent=`#bugtab{position:fixed;right:0;top:22%;z-index:50;width:26px;height:50px;padding:0;border:1px solid #17202e;border-right:0;border-radius:11px 0 0 11px;background:#ffd23f;color:#17202e;display:grid;place-items:center;cursor:pointer;opacity:.85;touch-action:manipulation}#bugtab[hidden]{display:none}#bugtab svg{width:18px;height:18px}
#bug{border:0;border-radius:18px;padding:18px;width:min(460px,calc(100vw - 24px));max-height:calc(100dvh - 24px);margin:12px auto auto;background:#fffaf0;color:#17202e;font:16px/1.45 'Nunito Sans',system-ui,sans-serif}#bug::backdrop{background:#0c2147cc}#bug h2{margin:0 0 4px;font-size:24px;outline:0}#bug p{margin:0 0 10px}#bug textarea{display:block;width:100%;height:110px;padding:10px;border:2px solid #0f7480;border-radius:12px;background:#fff;color:inherit;font:inherit;resize:vertical}#bug small{display:block;margin:8px 0 12px;font-size:14px;line-height:1.4}#bug .r{display:flex;gap:8px}#bug .r button{flex:1;min-height:48px;border:0;border-radius:12px;background:#143673;color:#fff;font:inherit;font-weight:800;cursor:pointer}#bug .r .go{flex:2;background:#ffd23f;color:#17202e}#bug [role=status]{margin:0 0 10px;font-weight:700}#bug [role=status]:empty{display:none}#bugnote{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:60;pointer-events:none;background:#17202e;color:#fff;font:700 15px/1.3 'Nunito Sans',system-ui,sans-serif;padding:10px 16px;border-radius:12px;box-shadow:0 4px 14px #0006;max-width:88vw;text-align:center}`;
document.head.append(css);
const tab=document.createElement('button'),d=document.createElement('dialog');
tab.id='bugtab';tab.setAttribute('aria-label','Report a bug');tab.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M8 9a4 4 0 0 1 8 0M7 10h10v5a5 5 0 0 1-10 0ZM12 11v8M9 6 7 3.500M15 6l2-2.500M7 13H3M21 13h-4M7.500 17 4 20M16.500 17l3.500 3M7 10 4 8M17 10l3-2"/></svg>';
d.id='bug';d.innerHTML='<h2 tabindex="-1" autofocus>Report a bug</h2><p>What went wrong?</p><textarea id="bugtext" aria-label="What went wrong?" placeholder="I played a card and…"></textarea><small>A snapshot of the game goes along with it.</small><p role="status"></p><div class="r"><button class="go" data-b="send">Send report</button><button data-b="no">Cancel</button></div>';
document.body.append(tab,d);
const API='https://script.google.com/macros/s/AKfycbx4YiNkyPVp2qov4QOv62LGsEZ8YvVDrjpgYVC9RIbHgp0ffn6mzVDwlsriJvqf7hs8Vw/exec',PK='game-table-reporter-2',read=k=>{try{return localStorage.getItem(k)||''}catch{return''}};
const call=async o=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),25000);try{return await(await fetch(API,{method:'POST',body:JSON.stringify({rep:read(PK),key:read('game-table-admin'),...o}),signal:c.signal})).json()}finally{clearTimeout(t)}};
window.bugPass={api:API,on:()=>!!read(PK),set:k=>{try{k?localStorage.setItem(PK,k):localStorage.removeItem(PK)}catch{}window.bugPass.show()},show:()=>{tab.hidden=!(read(PK)||read('game-table-admin'))}};window.bugPass.show();
// someone taken off the list in the sheet loses the tab the next time the site opens
if(read(PK)&&!read('game-table-admin'))call({what:'check'}).then(r=>{if(r.off)window.bugPass.set('')}).catch(()=>{});
const box=d.querySelector('textarea'),note=d.querySelector('[role=status]');
box.addEventListener('input',()=>{note.textContent=''});
let info='';
const details=()=>{let t='',state='';try{t=document.getElementById('play')?.contentWindow?.bugInfo?.()||'On the main screen';state=document.getElementById('play')?.contentWindow?.bugState?.()||''}catch(e){t='Details failed: '+e.message}
  const b=navigator.userAgent.match(/(Android [\d.]+|iPhone OS [\d_]+|Windows|Mac OS X)/)?.[0]||'';return t+`\nPhone: ${innerWidth}x${innerHeight}, ${window.FGDApp?'app':'browser'}${b?', '+b:''}\nTime: ${new Date().toLocaleString()}`+(state?'\n\nState: '+state.slice(0,40000):'')};
// the details are taken when the tab is tapped, before anything else can move on
tab.addEventListener('click',()=>{info=details();note.textContent='';d.showModal()});
// Reports go to the script behind a private spreadsheet. One that can't be sent is kept and tried again later.
const KEY='game-table-bugs';
const waiting=()=>{try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return[]}},keep=l=>{try{localStorage.setItem(KEY,JSON.stringify(l))}catch{}};
const send=async([what,more,id])=>{const r=await call({what:'report',text:what,more,id});if(r.ok||r.empty)return true;if(r.off){keep([]);window.bugPass.set('');toast('Bug reporting is turned off on this phone.');return false}throw Error('try later')};
let busy=null;const flush=()=>busy??=(async()=>{await 0;try{if(!read(PK)&&!read('game-table-admin'))return false;for(let l;(l=waiting()).length;){if(!l[0][2]){l[0][2]=crypto.randomUUID();keep(l)}if(!await send(l[0]))return false;l=waiting();l.shift();keep(l)}return true}catch{return false}finally{busy=null}})();
const toast=t=>{document.getElementById('bugnote')?.remove();const n=document.createElement('div');n.id='bugnote';n.setAttribute('role','status');n.textContent=t;document.body.append(n);setTimeout(()=>n.remove(),2600)};
addEventListener('online',()=>flush());flush();
d.addEventListener('click',async e=>{const k=e.target.dataset?.b;if(k==='no'){d.close();return}if(k!=='send')return;
  const what=box.value.trim();if(!what){note.textContent='Type a few words about what happened first.';box.focus();return}
  // the box closes right away, so the game is never held up by a slow connection. The report is saved first and goes out behind the scenes
  keep([...waiting(),[what,info,crypto.randomUUID()]].slice(-10));box.value='';box.blur();d.close();toast(navigator.onLine===false?'Saved. It will send when you’re back online.':'Thanks! Sending your report.');await busy;flush()});
}
