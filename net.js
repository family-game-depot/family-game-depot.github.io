// Play on separate phones. One device hosts the game; the others join with a QR code or a 5-letter code.
// The host's device keeps the real game. Whoever's turn it is plays on their own screen and sends the result to the host,
// which checks it was their turn and passes it on to everyone.
// o: {game:'G'|'S', title, min, max, get(), set(g), start(names, computers), actor(g), message(seat, m)}
function Net(o){
  const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789',rnd=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>ABC[x%ABC.length]).join('');
  const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}}};
  const KEY='game-table-room-'+o.game,esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  let dev=ls.get('game-table-device');if(!dev){dev=rnd(12);ls.set('game-table-device',dev)}
  const N={on:false,host:false,seat:null,rev:0,code:'',people:[],seats:[],bots:0,ask:[],line:[],pick:null,teams:null};
  let peer=null,conn=null,conns=new Map(),heard=new Map(),seen=0,beat=0,again=0,relay=null,tries=0,started=0,moved=0,indirect=false,stage='',note='',closed=true,name=ls.get('game-table-name')||'';
  const box=document.createElement('div'),bar=document.createElement('div');box.className='net';box.hidden=true;bar.className='netbar';bar.hidden=true;
  const css=document.createElement('style');css.textContent=`.net .bts{display:grid;gap:8px;margin:0 0 6px}.net .bts>div{display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:#ffffff14;border-radius:12px;padding:8px 10px}.net .bts i{width:22px;height:22px;border-radius:50%;flex:none}.net .bts button[aria-pressed=true]{background:#ffd23f;color:#0c2147}.net .bts span{font-weight:700}.net .bts em{opacity:.8}.net{position:fixed;inset:0;z-index:20;background:#0c2147;color:#fff;overflow-y:auto;font:16px/1.45 'Nunito Sans',system-ui,sans-serif}.net[hidden],.netbar[hidden]{display:none}.net>div{max-width:560px;margin:auto;padding:20px 18px 32px}.net h2{font:400 32px/1.1 'Alfa Slab One','Lilita One',Rockwell,Georgia,serif;margin:0 0 6px}.net p{margin:0 0 12px}.net .qr{background:#fff;border-radius:16px;padding:12px;width:min(260px,64vw);margin:14px auto}.net .qr svg{display:block;width:100%;height:auto}.net .code{font:800 38px/1 ui-monospace,Consolas,monospace;letter-spacing:.14em;text-align:center;margin:0 0 4px}.net .ctr{text-align:center}.net label{display:block;font-weight:700;margin-bottom:12px}.net input{display:block;width:100%;height:48px;border:0;border-radius:10px;padding:0 12px;margin-top:4px;font:inherit;font-size:17px;background:#fffaf0;color:#17202e}.net button,.netbar button{font:inherit;font-weight:800;min-height:46px;border:0;border-radius:10px;padding:8px 18px;background:#fff;color:#143673;cursor:pointer;touch-action:manipulation}.net button.go{background:#ffd23f;color:#17202e}.net button:disabled{opacity:.45}.net .r{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}.net .r button{flex:1 1 140px}.net ul{list-style:none;margin:0 0 14px;padding:0}.net li{background:#ffffff1c;border-radius:10px;padding:10px 12px;margin-bottom:6px;font-weight:700}.net .ask{display:flex;gap:8px;align-items:center;background:#ffd23f;color:#17202e;border-radius:12px;padding:10px 12px;margin-bottom:12px}.net .ask span{flex:1}.net .ask .go{background:#17202e;color:#fff}.net .n{display:flex;align-items:center;gap:12px}.net .n b{font-size:22px;min-width:22px;text-align:center}.net .n button{width:46px;padding:0;font-size:22px}.netbar{position:fixed;left:8px;right:8px;top:6px;z-index:15;background:#17202e;color:#fff;border-radius:12px;padding:8px 10px 8px 14px;display:flex;gap:10px;align-items:center;justify-content:space-between;font:700 14px/1.3 'Nunito Sans',system-ui,sans-serif;box-shadow:0 3px 14px #0006;max-width:560px;margin:auto}.netbar button{min-height:40px;padding:4px 12px;font-size:14px;background:#ffd23f;color:#17202e;flex:none}`;
  document.head.append(css);document.body.append(box,bar);
  const site=()=>{try{return parent.location.href.split('#')[0].replace(/index\.html$/,'')}catch{return location.href.split('#')[0]}};
  const pid=c=>'game-table-'+c.toLowerCase(),opts=()=>window.NET_PEER||(()=>{try{return parent.NET_PEER}catch{}})()||{};
  const relays=()=>window.NET_RELAY||(()=>{try{return parent.NET_RELAY}catch{}})()||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
  const send=(c,m)=>{try{c?.open&&c.send(JSON.stringify(m))}catch{}};
  const all=m=>conns.forEach(c=>send(c,m));
  const state=force=>({t:'state',rev:N.rev,g:o.get(),seats:N.seats,force:!!force});
  const keep=()=>ls.set(KEY,N.on?{host:N.host,code:N.code,at:Date.now(),...(N.host?{people:N.people,seats:N.seats,rev:N.rev,g:o.get(),bots:N.bots}:{})}:null);
  const online=d=>d===dev||!!conns.get(d)?.open;
  // Get Hooked: with 4 or more, players share boats. N.line is the seating order; the first of each boat, then the partners.
  const boatCount=n=>n===4?2:3,DOTS=['#e8432e','#ffc933','#fbfaf4'];
  function line(){const bn=o.botNames?o.botNames(N.people.map(p=>p.name),N.bots):[],a=[...N.people.map((p,i)=>({k:p.dev,name:p.name,human:true,i})),...bn.map((name,i)=>({k:'bot'+i,name,human:false,i:-1}))];
    N.line=[...N.line.filter(k=>a.some(x=>x.k===k)),...a.map(x=>x.k).filter(k=>!N.line.includes(k))];return N.line.map(k=>a.find(x=>x.k===k))}
  const boats=()=>{if(!o.botNames)return null;const E=line(),n=E.length;if(o.teamsOn&&!o.teamsOn(n))return null;return n<4?null:Array.from({length:boatCount(n)},(_,b)=>[b,b+boatCount(n)].filter(i=>i<n).map(i=>({i,name:E[i].name,human:E[i].human})))};
  const boatView=(t,tap)=>!t?'':`<p style="margin-top:14px"><b>${o.teamWord||'Boats'}</b>${tap?'<br>Tap two players to trade their places.':''}</p><div class="bts">${t.map((b,i)=>`<div><i style="background:${DOTS[i]}"></i>${b.map(p=>tap?`<button data-n="swap" data-i="${p.i}" aria-pressed="${N.pick===p.i}">${esc(p.name)}${p.human?'':' (computer)'}</button>`:`<span>${esc(p.name)}</span>`).join('')}${b.length<2?'<em>on their own</em>':''}</div>`).join('')}</div>`;
  const lobbyMsg=()=>({t:'lobby',people:N.people.map(p=>({name:p.name,on:online(p.dev)})),teams:boats(),bots:N.bots});
  function stop(){closed=true;tries++;const r=relay;relay=null;setTimeout(()=>r?.close(),0);clearInterval(beat);clearTimeout(again);const p=peer;peer=null;conn=null;conns.forEach(c=>{if(c.relay)try{c.close()}catch{}});conns.clear();heard.clear();try{p?.destroy()}catch{}}

  // ---------- host ----------
  function wire(c){c.on('data',d=>{let m;try{m=JSON.parse(d)}catch{return}onHost(c,m)});c.on('close',()=>gone(c));c.on('error',()=>gone(c))}
  function openRoom(){closed=false;clearTimeout(again);if(!relay)relay=Relay({code:N.code,urls:relays(),host:true,conn:wire,up:render});const p=peer=new Peer(pid(N.code),opts());
    p.on('open',()=>{note='';render()});
    p.on('connection',wire);
    p.on('disconnected',()=>{if(!closed&&peer===p)setTimeout(()=>{try{!p.destroyed&&p.disconnected&&p.reconnect()}catch{}},1500)});
    p.on('error',e=>{if(closed||peer!==p)return;if(['peer-unavailable','webrtc'].includes(e.type))return;note=e.type==='unavailable-id'?'Reopening the room…':'Can’t reach the internet. Trying again…';render();again=setTimeout(()=>{if(closed)return;try{p.destroy()}catch{}openRoom()},3000)});
    clearInterval(beat);beat=setInterval(()=>{all({t:'ping',...(stage==='game'?{rev:N.rev}:{})});N.ask.forEach(a=>send(a.c,{t:'ping'}));const t=Date.now();conns.forEach((c,d)=>{if(t-(heard.get(d)||0)>13000){try{c.close()}catch{}gone(c)}})},4000)}
  function gone(c){if(N.ask.some(a=>a.c===c)){N.ask=N.ask.filter(a=>a.c!==c);render()}if(c.dev&&conns.get(c.dev)===c){conns.delete(c.dev);if(stage==='lobby')all(lobbyMsg());render()}}
  function onHost(c,m){if(c.dev)heard.set(c.dev,Date.now());
    if(m.t==='hello'&&typeof m.dev==='string'){const nm=String(m.name||'Player').trim().slice(0,14)||'Player';c.dev=m.dev;heard.set(m.dev,Date.now());
      if(stage==='game'){const i=N.seats.indexOf(m.dev);if(i<0){send(c,{t:'no',why:'That game has already started. Ask the host to start a new one.'});return}
        const old=conns.get(m.dev);conns.set(m.dev,c);if(old&&old!==c)try{old.close()}catch{}
        const g=o.get();if(!g.players[i].human){g.players[i].human=true;N.push();o.set(g)}send(c,state(true));render();return}
      const p=N.people.find(p=>p.dev===m.dev);if(!p){if(N.people.length>=o.max){send(c,{t:'no',why:'This game is full.'});return}N.ask=N.ask.filter(a=>a.dev!==m.dev);N.ask.push({dev:m.dev,name:nm,c});send(c,{t:'hold'});render();return}
      p.name=nm;conns.set(m.dev,c);N.bots=Math.min(N.bots,o.max-N.people.length);keep();all(lobbyMsg());render();return}
    const seat=N.seats.indexOf(c.dev);if(stage!=='game'||seat<0||conns.get(c.dev)!==c)return;
    if(m.t==='move'){const g=o.get();if(m.base===N.rev&&o.actor(g)===seat&&m.g?.players?.length===g.players.length){N.rev++;o.before?.(seat,g);o.set(m.g);o.after?.(seat,g);all(state());keep()}else send(c,state(true))}
    if(m.t==='msg'){if(o.message?.(seat,m.m)){N.push();o.set(o.get())}else send(c,state(true))}}

  // ---------- everyone else ----------
  // try a direct connection first; if that isn't up in 3 seconds, try the relay as well and keep whichever answers
  function connect(){closed=false;clearTimeout(again);clearInterval(beat);const old=peer,or=relay,me=++tries;peer=relay=conn=null;try{old?.destroy()}catch{}or?.close();started=Date.now();
    const live=()=>!closed&&me===tries,retry=()=>{if(!live())return;tries++;clearInterval(beat);conn=null;render();again=setTimeout(connect,1500)};
    const win=c=>{if(!live()||conn?.open){try{c.close()}catch{}return}conn=c;seen=Date.now();indirect=!!c.relay;c.on('data',d=>{if(conn!==c)return;seen=Date.now();let m;try{m=JSON.parse(d)}catch{return}onGuest(m)});c.on('close',()=>{if(conn===c)retry()});
      if(c.relay){const p=peer;peer=null;try{p?.destroy()}catch{}}else{relay?.close();relay=null}send(c,{t:'hello',dev,name})};
    try{const p=peer=new Peer(opts());p.on('open',()=>{if(!live()||peer!==p)return;const c=p.connect(pid(N.code),{reliable:true});c.on('open',()=>win(c));c.on('error',()=>{})});p.on('error',()=>{})}catch{}
    const go=()=>{if(live()&&!conn?.open&&!relay)relay=Relay({code:N.code,urls:relays(),conn:win})};indirect?go():setTimeout(go,3000);
    setTimeout(()=>{if(live()&&!conn?.open&&stage==='joining'){note='Can’t find that game yet. Check the code, and that the host’s screen is on and says Room open. Still trying…';render()}},11000);
    beat=setInterval(()=>{if(conn?.open){send(conn,{t:'ping'});if(Date.now()-seen>13000)retry()}else if(Date.now()-started>20000)retry()},4000)}
  function onGuest(m){
    // a message can get lost on the way; the host's heartbeat shows whether both sides are at the same point
    if(m.t==='ping'&&stage==='game'&&m.rev!=null){if(m.rev>N.rev)send(conn,{t:'hello',dev,name});else if(m.rev<N.rev&&Date.now()-moved>3500){N.rev=m.rev+1;moved=Date.now();send(conn,{t:'move',base:m.rev,g:o.get()})}}
    if(m.t==='no'){stop();N.on=false;keep();stage='join';note=m.why;render()}
    if(m.t==='hold'){stage='wait';note='hold';N.people=[];render()}
    if(m.t==='lobby'){stage='wait';note='';N.people=m.people;N.bots=m.bots;N.teams=m.teams;render()}
    if(m.t==='bye'){stop();N.on=false;keep();stage='join';note='The host ended the game.';o.set(null);render()}
    if(m.t==='state'){if(!m.force&&stage==='game'&&m.rev<=N.rev)return;stage='game';note='';N.rev=m.rev;N.seats=m.seats;N.seat=m.seats.indexOf(dev);o.set(m.g);render()}}
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'||closed)return;if(N.host){if(peer?.disconnected&&!peer.destroyed)try{peer.reconnect()}catch{}relay?.wake()}else if(conn?.open?Date.now()-seen>9000:Date.now()-started>6000)connect()});

  // keep the screen on while playing, where the phone allows it
  // inside the Android app, the app keeps the screen on and opens the phone's share sheet
  setInterval(()=>{if(N.on&&window.FGDApp)FGDApp.awake()},8000);
  let wake=null;const awake=async()=>{try{if(N.on&&document.visibilityState==='visible'&&(!wake||wake.released))wake=await navigator.wakeLock?.request('screen')}catch{}};
  document.addEventListener('visibilitychange',awake);document.addEventListener('click',awake);

  // ---------- called by the game ----------
  N.push=()=>{if(!N.on)return;N.rev++;if(N.host){all(state());keep()}else{moved=Date.now();send(conn,{t:'move',base:N.rev-1,g:o.get()})}};
  N.msg=m=>send(conn,{t:'msg',m});
  N.lobby=()=>{if(!N.host||!N.on){stop();Object.assign(N,{on:true,host:true,rev:0,code:o.game+rnd(4),people:[{dev,name:name||'Host'}],seats:[],bots:0,ask:[],line:[],pick:null});openRoom()}stage='lobby';N.seats=[];N.people=N.people.filter(p=>online(p.dev));keep();all(lobbyMsg());render()};
  N.join=code=>{stop();Object.assign(N,{on:false,host:false,seat:null,code:code.toUpperCase(),people:[]});stage='join';note='';render()};
  N.saved=()=>{const r=ls.get(KEY);return r&&Date.now()-r.at<12*36e5&&(!r.host||r.g)?r:null};
  N.resume=()=>{const r=N.saved();if(!r)return;stop();if(r.host){Object.assign(N,{on:true,host:true,rev:r.rev,code:r.code,people:r.people,seats:r.seats,bots:r.bots,seat:r.seats.indexOf(dev)});stage='game';openRoom();o.set(r.g);render()}else{Object.assign(N,{on:true,host:false,rev:0,code:r.code,seat:null});stage='joining';connect();render()}};
  N.leave=()=>{if(N.host)all({t:'bye'});N.on=false;keep();stage='';note='';setTimeout(stop,N.host?300:0);render()};
  N.here=i=>N.seats[i]!=null&&online(N.seats[i]);
  N.quit=()=>{N.host?N.lobby():N.leave()};
  Object.defineProperty(N,'dev',{value:dev});

  // ---------- screens ----------
  function render(){
    const typing=box.contains(document.activeElement)&&document.activeElement.tagName==='INPUT'?[document.activeElement.id,document.activeElement.selectionStart]:null;
    box.hidden=!['lobby','join','joining','wait'].includes(stage);
    if(!box.hidden){let h='';const list=ps=>`<ul>${ps.map((p,i)=>`<li>${esc(p.name)}${i===0?' (host)':''}${p.on===false?', disconnected':''}</li>`).join('')}${N.bots?`<li>${N.bots} computer player${N.bots>1?'s':''}</li>`:''}</ul>`;
      if(stage==='lobby'){const url=site()+'#'+N.code,q=qrcode(0,'M');q.addData(url);q.make();const n=N.people.length+N.bots,ready=!!peer?.open||!!relay?.up();
        h=`<h2>${esc(o.title)}</h2>${N.ask.map((a,i)=>`<div class="ask"><span><b>${esc(a.name)}</b> wants to join</span><button class="go" data-n="yes" data-i="${i}">Approve</button><button data-n="no" data-i="${i}">No</button></div>`).join('')}<p>Each player scans this with their phone camera, or you can send them a link. They can be anywhere with internet. Keep this screen on.</p><div class="qr">${q.createSvgTag({cellSize:4,margin:0,scalable:true})}</div><p class="code">${N.code}</p><p class="ctr">Or open the site and enter this code.</p><p class="ctr"><button data-n="share" id="share">${N.copied?"Link copied":"Send invite link"}</button></p><p class="ctr" role="status"><b>${esc(ready?'Room open':note||'Opening the room…')}</b></p><label>Your name<input id="netname" maxlength="14" autocomplete="off" value="${esc(N.people[0].name)}"></label><p><b>Players</b></p>${list(N.people.map(p=>({name:p.name,on:online(p.dev)})))}<div class="n"><button data-n="less" aria-label="Fewer computer players" ${N.bots?'':'disabled'}>−</button><b>${N.bots}</b><button data-n="more" aria-label="More computer players" ${n<o.max?'':'disabled'}>+</button><span>computer players</span></div>${boatView(boats(),true)}${o.extra?o.extra(n):''}${n<o.min?`<p style="margin-top:12px">You need at least ${o.min} players.</p>`:''}<div class="r"><button class="go" data-n="start" style="flex:1 1 100%" ${n>=o.min?'':'disabled'}>Start the game with ${n} players</button>${N.sure?'<p style="flex:1 1 100%"><b>Cancel the game? Everyone who joined will be sent out.</b></p><button data-n="stay">Keep waiting</button><button data-n="leave">Yes, cancel it</button>':'<button data-n="ask">Cancel this game</button>'}</div>`}
      if(stage==='join'||stage==='joining')h=`<h2>Join ${esc(o.title)}</h2><p>Game code ${esc(N.code)}</p><label>Your name<input id="netname" maxlength="14" autocomplete="off" value="${esc(name)}"></label>${note?`<p role="status"><b>${esc(note)}</b></p>`:''}<div class="r"><button class="go" data-n="join" ${stage==='joining'?'disabled':''}>${stage==='joining'?'Joining…':'Join game'}</button><button data-n="leave">Cancel</button></div>`;
      if(stage==='wait')h=`<h2>${note==='hold'?'Almost there':'You’re in!'}</h2><p role="status">${!conn?.open?'Reconnecting…':note==='hold'?'Waiting for the host to approve you.':'Waiting for the host to start.'}</p>${list(N.people)}${note==='hold'?'':boatView(N.teams)}<div class="r"><button data-n="leave">Leave</button></div>`;
      box.innerHTML='<div>'+h+'</div>'}
    if(typing){const e=document.getElementById(typing[0]);if(e){e.focus();try{e.setSelectionRange(typing[1],typing[1])}catch{}}}
    let b='';const g=stage==='game'?o.get():null;
    if(g&&N.host){const i=N.seats.findIndex((d,i)=>d&&g.players[i].human&&!online(d));if(i>=0)b=`<span>${esc(g.players[i].name)} is disconnected.</span><button data-n="bot" data-i="${i}">Let the computer play</button>`}
    if(g&&!N.host&&!conn?.open)b='<span>Reconnecting to the host…</span>';
    if(bar.dataset.h!==b){bar.dataset.h=b;bar.innerHTML=b}bar.hidden=!b}
  const click=e=>{const b=e.target.closest('[data-n]');if(!b||b.disabled)return;const k=b.dataset.n;if(k==='opt'){o.option?.(+b.dataset.i);render();return}
    // phones open their own share sheet (texts, WhatsApp, email); anything else copies the link
    if(k==='share'){const url=site()+'#'+N.code,text='Join our game of '+o.title+' Code: '+N.code;if(window.FGDApp){FGDApp.share(o.title,text+'\n'+url);return}const copy=()=>navigator.clipboard.writeText(url).then(()=>{N.copied=true;render();setTimeout(()=>{N.copied=false;render()},3000)}).catch(()=>prompt('Copy this link:',url));if(navigator.share&&matchMedia('(pointer:coarse)').matches)navigator.share({title:o.title,text,url}).catch(e=>{if(e.name!=='AbortError')copy()});else copy();return}
   
    if(k==='ask'){N.sure=true;render();return}N.sure=false;
    if(k==='less')N.bots--;if(k==='more')N.bots++;if(k==='swap'){const i=+b.dataset.i;if(N.pick==null)N.pick=i;else{if(N.pick!==i){line();[N.line[i],N.line[N.pick]]=[N.line[N.pick],N.line[i]];all(lobbyMsg())}N.pick=null}}else N.pick=null;if(k==='less'||k==='more'){keep();all(lobbyMsg())}
    if(k==='start'){N.people=N.people.filter(p=>online(p.dev));const {g,order}=o.start(N.people.map(p=>p.name),N.bots,line());N.seats=order.map(i=>N.people[i]?.dev??null);N.seat=N.seats.indexOf(dev);N.rev++;stage='game';o.set(g);all(state(true));keep()}
    if(k==='yes'||k==='no'){const a=N.ask.splice(+b.dataset.i,1)[0];if(a){if(k==='yes'&&N.people.length<o.max){N.people.push({dev:a.dev,name:a.name});conns.set(a.dev,a.c);heard.set(a.dev,Date.now());N.bots=Math.min(N.bots,o.max-N.people.length);keep();all(lobbyMsg())}else send(a.c,{t:'no',why:k==='no'?'The host didn’t let you in.':'This game is full.'})}}
    if(k==='join'){name=(document.getElementById('netname').value.trim()||'Player').slice(0,14);ls.set('game-table-name',name);N.on=true;stage='joining';note='';keep();connect()}
    if(k==='bot'){const g=o.get();g.players[+b.dataset.i].human=false;N.push();o.set(g)}
    if(k==='leave'){N.leave();o.set(null);return}
    render()};
  box.addEventListener('click',click);bar.addEventListener('click',click);
  box.addEventListener('input',e=>{if(e.target.id==='netname'&&stage==='lobby'){name=e.target.value.slice(0,14);N.people[0].name=name.trim()||'Host';ls.set('game-table-name',name.trim());keep();all(lobbyMsg())}});
  setInterval(()=>{if(stage==='game'||stage==='wait')render()},2000);
  return N}
