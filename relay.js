// Backup route for separate phones. When two devices can't reach each other directly, messages go through a free public
// message relay (MQTT over a secure web socket) instead, encrypted with a key made from the room code.
// Relay({code, urls, host, conn(c), up()}): the host gets a c for each guest; a guest gets one c when the host answers.
function Relay(o){
  const te=new TextEncoder(),td=new TextDecoder(),hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join(''),id=()=>hex(crypto.getRandomValues(new Uint8Array(8)));
  const socks=o.urls.map(url=>({url,ws:null,up:false,n:0,buf:new Uint8Array(0)})),guests=new Map(),cid=id();let shut=false,key,base,mine=null,hi=0,out=Promise.resolve(),inn=Promise.resolve();
  const ready=(async()=>{const c=te.encode(o.code.toUpperCase());base='game-table/'+hex(await crypto.subtle.digest('SHA-256',te.encode('room:'+o.code.toUpperCase()))).slice(0,24);
    key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:te.encode('family-game-table'),iterations:100000,hash:'SHA-256'},await crypto.subtle.importKey('raw',c,'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt'])})();
  const join=(...a)=>{const r=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let i=0;for(const x of a){r.set(x,i);i+=x.length}return r},str=t=>{const b=te.encode(t);return join([b.length>>8,b.length&255],b)};
  const packet=(type,body)=>{const l=[];let n=body.length;do{let b=n%128;n=n>>7;l.push(n?b|128:b)}while(n);return join([type],l,body)};
  const put=(s,p)=>{if(s.up&&s.ws.readyState===1)s.ws.send(p)};
  // sealing takes a moment, so messages wait in line to stay in order
  const pub=(ss,to,m)=>{out=out.then(async()=>{await ready;const iv=crypto.getRandomValues(new Uint8Array(12)),d=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,te.encode(JSON.stringify(m)))),p=packet(0x30,join(str(base+'/'+to),iv,d));ss.forEach(s=>put(s,p))}).catch(()=>{})};
  function pipe(s,to,bye){const on={},c={open:true,relay:true,sock:s,on(k,f){(on[k]??=[]).push(f)},emit(k,v){(on[k]||[]).forEach(f=>f(v))},send(d){if(c.open)pub([c.sock],to,{k:'d',f:cid,d})},close(quiet){if(!c.open)return;if(!quiet)pub([c.sock],to,{k:'bye',f:cid});c.open=false;bye?.();c.emit('close')}};return c}
  function got(s,m){if(shut||!m)return;
    if(o.host){let c=guests.get(m.f);if(m.k==='hi'){if(!c){c=pipe(s,m.f,()=>guests.delete(m.f));guests.set(m.f,c);o.conn(c)}pub([s],m.f,{k:'hi'});return}
      if(!c)return;c.sock=s;if(m.k==='d')c.emit('data',m.d);if(m.k==='bye')c.close(true);return}
    if(m.k==='hi'&&!mine){clearInterval(hi);mine=pipe(s,'h');o.conn(mine)}else if(mine?.open){if(m.k==='d')mine.emit('data',m.d);if(m.k==='bye')mine.close(true)}}
  function read(s,d){s.buf=join(s.buf,d);for(;;){const b=s.buf;let i=1,n=0,k=1,x;do{if(i>=b.length)return;x=b[i++];n+=(x&127)*k;k*=128}while(x&128);if(b.length<i+n)return;const type=b[0]>>4,body=b.slice(i,i+n);s.buf=b.slice(i+n);
      if(type===2){if(body[1]){s.ws.close();return}s.up=true;s.n=0;s.ws.send(packet(0x82,join([0,1],str(base+(o.host?'/h':'/'+cid)),[0])))}
      if(type===9){o.up?.();if(!o.host&&!mine)hello()}
      if(type===3){const l=body[0]*256+body[1],q=body.slice(2+l+((b[0]>>1)&3?2:0));inn=inn.then(async()=>got(s,JSON.parse(td.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:q.slice(0,12)},key,q.slice(12)))))).catch(()=>{})}}}
  const hello=()=>pub(socks,'h',{k:'hi',f:cid});
  async function open(s){await ready;if(shut)return;clearTimeout(s.t);let w;try{w=new WebSocket(s.url,'mqtt')}catch{return}w.binaryType='arraybuffer';s.ws=w;s.up=false;s.buf=new Uint8Array(0);s.at=Date.now();
    w.onopen=()=>w.send(packet(0x10,join(str('MQTT'),[4,2,0,40],str('gt'+id()))));w.onmessage=e=>{s.at=Date.now();try{read(s,new Uint8Array(e.data))}catch{}};
    w.onclose=()=>{if(s.ws!==w)return;s.up=false;o.up?.();if(!shut)s.t=setTimeout(()=>open(s),Math.min(15000,1000*2**s.n++))}}
  socks.forEach(s=>open(s).catch(()=>{}));if(!o.host)hi=setInterval(hello,1500);
  const tick=setInterval(()=>socks.forEach(s=>{if(s.up){put(s,packet(0xC0,new Uint8Array(0)));if(Date.now()-s.at>35000)s.ws.close()}}),15000);
  return{up:()=>socks.some(s=>s.up),wake(){socks.forEach(s=>{if(!s.ws||s.ws.readyState>1){s.n=0;open(s)}})},
    close(){if(shut)return;mine?.close();guests.forEach(c=>c.close());out.then(()=>setTimeout(()=>{shut=true;clearInterval(hi);clearInterval(tick);socks.forEach(s=>{clearTimeout(s.t);try{s.ws?.close()}catch{}})},50))}}}
