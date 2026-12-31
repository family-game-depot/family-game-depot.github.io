// The hidden bug report list. Tap the "Family Game Depot" title on the main screen 7 times, then enter the code.
// Nothing here can read the reports without the code: the script behind API checks it and only then answers.
{
const API=window.bugPass.api,KEY='game-table-admin';
// testing games that a person with a bug report code may see too, by their scrambled name on the Bug reporters tab
const SEES={'af59fd7a9efa':'hoss'};
const css=document.createElement('style');css.textContent=`#bugtab{overflow:visible}#bugtab b{position:absolute;left:-9px;top:-9px;min-width:22px;height:22px;padding:0 5px;border-radius:11px;background:#cf2027;color:#fff;font:800 13px/22px 'Nunito Sans',system-ui,sans-serif;text-align:center}
#adm{border:0;border-radius:18px;padding:18px;width:min(560px,calc(100vw - 24px));max-height:calc(100dvh - 24px);margin:12px auto auto;background:#fffaf0;color:#17202e;font:16px/1.45 'Nunito Sans',system-ui,sans-serif}#adm::backdrop{background:#0c2147cc}#adm h2{margin:0 0 6px;font-size:24px;outline:0}#adm p{margin:0 0 10px}#adm input{display:block;width:100%;height:48px;margin:0 0 10px;padding:0 12px;border:2px solid #143673;border-radius:12px;background:#fff;color:inherit;font:inherit}#adm button{min-height:46px;padding:0 14px;border:0;border-radius:12px;background:#143673;color:#fff;font:inherit;font-weight:800;cursor:pointer}#adm button.go{background:#ffd23f;color:#17202e}#adm button:disabled{opacity:.5}#adm .r{display:flex;gap:8px;flex-wrap:wrap}#adm .r button{flex:1 1 auto}#adm [role=status]{font-weight:700}#adm [role=status]:empty{display:none}
#adm ul{list-style:none;margin:0 0 12px;padding:0}#adm li{padding:12px 0;border-top:1px solid #0002}#adm li.ok{opacity:.6}#adm li strong{display:block;overflow-wrap:anywhere}#adm li small{display:block;font-size:14px;margin:2px 0 8px}#adm li button{min-height:40px;font-size:15px}#adm pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.4 ui-monospace,monospace;background:#17202e12;border-radius:8px;padding:8px;margin:6px 0 8px}#adm summary{cursor:pointer;font-size:14px;min-height:32px}`;
document.head.append(css);
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const d=el('dialog',{id:'adm'});document.body.append(d);
let key='';try{key=localStorage.getItem(KEY)||''}catch{}
const remember=k=>{key=k;try{k?localStorage.setItem(KEY,k):localStorage.removeItem(KEY)}catch{}window.showTests?.();window.bugPass?.show()};
const digest=async c=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(c)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const ask=async(what,more={},k=key)=>(await fetch(API,{method:'POST',body:JSON.stringify({what,key:k,...more})})).json();
function badge(n){const t=document.getElementById('bugtab');if(!t)return;t.querySelector('b')?.remove();if(key&&n)t.append(el('b',{textContent:n>99?'99+':n}));t.setAttribute('aria-label','Report a bug'+(key&&n?`. ${n} reports waiting`:''));
  const m=document.getElementById('bug');m?.querySelector('[data-see]')?.remove();if(key&&m){const b=el('button',{type:'button',textContent:n?`See the reports (${n} new)`:'See the reports'});b.dataset.see='1';b.style.cssText='display:block;width:100%;min-height:44px;margin:0 0 12px;border:0;border-radius:12px;background:#143673;color:#fff;font:inherit;font-weight:800;cursor:pointer';b.onclick=()=>{m.close();open()};m.prepend(b)}}
async function check(){if(!key||document.hidden)return;try{const r=await ask('count');if(r.ok)badge(r.open)}catch{}}
const top_=t=>el('h2',{textContent:t,tabIndex:-1,autofocus:true}),shut=()=>el('button',{type:'button',textContent:'Close',onclick:()=>d.close()});
function login(msg=''){const a=el('input',{type:'password',autocomplete:'off',placeholder:'Code'}),b=el('input',{type:'password',autocomplete:'off',placeholder:'Type it again'}),s=el('p',{textContent:msg}),go=el('button',{className:'go',textContent:'Open'}),t=el('p',{textContent:'Enter your code.'});a.setAttribute('aria-label','Code');b.setAttribute('aria-label','Code again');s.setAttribute('role','status');b.style.display='none';let fresh=false;
  const f=el('form',{},a,b,s,el('div',{className:'r'},go,shut()));f.onsubmit=async e=>{e.preventDefault();const c=a.value;if(!c)return;
    if(fresh){if(c.length<8){s.textContent='Use at least 8 letters or numbers.';return}if(c!==b.value){s.textContent='Those two don’t match.';return}}
    go.disabled=true;s.textContent='Checking…';try{const k=await digest('family-game-depot:'+c),r=await ask(fresh?'choose':'enter',{rep:await digest('fgd-reporter:'+c.replace(/\s/g,'').toLowerCase())},k);
      if(r.reporter){window.bugPass.set(await digest('fgd-reporter:'+c.replace(/\s/g,'').toLowerCase()));const G=SEES[(await digest('fgd-name:'+r.reporter.trim().toLowerCase())).slice(0,12)]||'';try{localStorage.setItem('game-table-sees',G)}catch{}window.showTests?.();a.blur();d.replaceChildren(top_('Bug reporting is on'),el('p',{textContent:`Thanks, ${r.reporter}! Tap the yellow bug tab on the right edge any time something goes wrong.${G?' You can also try the new game on the main screen that’s marked Testing.':''}`}),el('div',{className:'r'},shut()));return}
      if(r.ok){remember(k);show(r);return}
      if(r.choose){fresh=true;b.style.display='';t.textContent='No code has been set yet. The one you type here becomes the code. Make it hard to guess.';go.textContent='Set the code';s.textContent='';b.focus()}
      else s.textContent=r.wait?'Too many wrong tries. Wait 10 minutes.':r.closed?'No code is set, and the time to choose one ran out. Run setup in the sheet’s script first.':r.error?'Something went wrong in the sheet’s script.':'That’s not the code.'}
    catch{s.textContent='Couldn’t reach the reports. Check your internet.'}go.disabled=false};
  d.replaceChildren(top_('Bug reports'),t,f);if(window.bugPass?.on())d.append(el('div',{className:'r',style:'margin-top:10px'},el('button',{type:'button',textContent:'Turn off bug reporting on this phone',onclick:()=>{window.bugPass.set('');window.showTests?.();d.close()}})))}
function show(r){badge(r.open);
  const item=x=>{const L=x.more.split('\n'),li=el('li',{className:x.done?'ok':''});
    li.append(el('strong',{textContent:x.text}),el('small',{textContent:(L[0]||'')+' · '+new Date(x.at).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+(x.done?' · Done':'')}),el('details',{},el('summary',{textContent:'Details'}),el('pre',{textContent:x.more})));return li};
  const open_=r.list.filter(x=>!x.done),done=r.list.filter(x=>x.done),kids=[top_('Bug reports'),el('p',{textContent:open_.length?open_.length+(open_.length===1?' report':' reports')+' to look at':'Nothing new. All caught up!'})];
  if(open_.length)kids.push(el('ul',{},...open_.map(item)));if(done.length)kids.push(el('details',{},el('summary',{textContent:`Done (${done.length})`}),el('ul',{},...done.map(item))));
  kids.push(el('div',{className:'r'},shut(),el('button',{type:'button',textContent:'Refresh',onclick:open}),el('button',{type:'button',textContent:'Hide on this phone',onclick:()=>{remember('');badge(0);d.close()}})));d.replaceChildren(...kids)}
async function open(){if(!d.open)d.showModal();if(!key)return login();d.replaceChildren(top_('Bug reports'),el('p',{textContent:'Loading…'}),el('div',{className:'r'},shut()));
  try{const r=await ask('list');if(r.ok)show(r);else if(r.error||r.wait)d.replaceChildren(top_('Bug reports'),el('p',{textContent:r.wait?'Too many wrong tries. Wait 10 minutes.':'Something went wrong in the sheet’s script.'}),el('div',{className:'r'},shut()));else{remember('');badge(0);login('Your code changed. Enter the new one.')}}catch{d.replaceChildren(top_('Bug reports'),el('p',{textContent:'Couldn’t reach the reports. Check your internet.'}),el('div',{className:'r'},shut()))}}
let n=0,last=0;document.querySelector('#home header h1')?.addEventListener('click',()=>{const t=Date.now();n=t-last<900?n+1:1;last=t;if(n>=7){n=0;open()}});
badge(0);check();setInterval(check,300000);document.addEventListener('visibilitychange',check);addEventListener('hashchange',check);
}
