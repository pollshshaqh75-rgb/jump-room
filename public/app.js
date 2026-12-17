import {drawQR} from './qr.js';
const $=id=>document.getElementById(id);
const status=s=>{$('status').textContent=s};
async function api(path,data){const res=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const out=await res.json();if(!res.ok)throw Error(out.error);return out}
const action=(id,fn)=>$(id).onclick=async()=>{try{await fn()}catch(e){status(e.message)}};
let session=null,events=null,others=[],keys=new Set(),pos={x:35,y:420,vy:0},ground=false,adminToken='',lastSend=0;
const platforms=[{x:0,y:470,w:150},{x:195,y:405,w:105},{x:345,y:340,w:105},{x:495,y:390,w:100},{x:635,y:315,w:105},{x:780,y:250,w:120},{x:930,y:185,w:130}];
function enter(s){session=s;pos={x:35,y:420,vy:0};ground=false;$('lobby').hidden=true;$('game').hidden=false;$('roomCode').textContent=s.code;$('qrbox').hidden=true;
events=new EventSource('/api/events?'+new URLSearchParams({room:s.code,key:s.key}));
events.onmessage=e=>{const r=JSON.parse(e.data);others=r.players.filter(p=>p.id!==myId);$('capacity').textContent='참가 '+r.players.length+' / '+(r.limit??'무제한');};
events.onerror=()=>status('연결을 재시도하고 있습니다');events.onopen=()=>status('방에 연결되었습니다');
}
let myId='';
// Identify the local player using the private session key returned at entry.
function start(s){myId=s.id;enter(s)}
action('create',async()=>start(await api('create',{name:$('name').value})));
action('join',async()=>start(await api('join',{name:$('name').value,code:$('code').value.trim()})));
action('leave',async()=>{if(!session)return;await api('leave',session);events.close();session=null;keys.clear();$('game').hidden=true;$('lobby').hidden=false;status('방에서 나왔습니다')});
action('expand',async()=>{await api('request',{...session,limit:5});status('정원 5명 확장 요청을 보냈습니다')});
action('unlock',async()=>{await api('request',{...session,limit:null});status('제한 해제 요청을 보냈습니다')});
function inviteURL(){return location.origin+'/?room='+session.code}
action('invite',async()=>{const url=inviteURL();drawQR($('qr'),url);$('inviteLink').textContent=url;$('qrbox').hidden=!$('qrbox').hidden});
action('copy',async()=>{await navigator.clipboard.writeText(inviteURL());status('초대 링크를 복사했습니다')});
const initial=new URLSearchParams(location.search).get('room');if(initial&&/^\d{6}$/.test(initial))$('code').value=initial;
const mapping={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'jump',ArrowUp:'jump',KeyW:'jump'};
addEventListener('keydown',e=>{if(session&&mapping[e.code]&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();keys.add(mapping[e.code])}});
addEventListener('keyup',e=>{if(mapping[e.code])keys.delete(mapping[e.code])});addEventListener('blur',()=>keys.clear());
document.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)};b.onpointerup=b.onpointercancel=()=>keys.delete(b.dataset.key)});
const ctx=$('field').getContext('2d');let prev=0,jumpHeld=false,won=false;
function frame(t){const dt=Math.min(2,(t-prev)/16.67||1);prev=t;
if(session&&!$('game').hidden){
 const dx=(Number(keys.has('right'))-Number(keys.has('left')))*4.5*dt;
 pos.x=Math.max(0,Math.min(1056,pos.x+dx));
 if(keys.has('jump')&&!jumpHeld&&ground){pos.vy=-14;ground=false}jumpHeld=keys.has('jump');
 const old=pos.y+42;pos.vy+=0.65*dt;pos.y+=pos.vy*dt;ground=false;
 if(pos.vy>=0)for(const p of platforms){if(pos.x+26>p.x&&pos.x<p.x+p.w&&old<=p.y&&pos.y+42>=p.y){pos.y=p.y-42;pos.vy=0;ground=true;break}}
 if(pos.y>520){pos={x:35,y:420,vy:0};won=false}
 if(pos.x>=970&&pos.y<185&&!won){won=true;status('🏆 정상 도착!')}
 ctx.fillStyle='#18263f';ctx.fillRect(0,0,1080,520);
 ctx.strokeStyle='#263953';for(let x=0;x<1080;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,520);ctx.stroke()}
 for(const p of platforms){ctx.fillStyle='#405676';ctx.fillRect(p.x,p.y,p.w,16);ctx.fillStyle='#73e8ce';ctx.fillRect(p.x,p.y,p.w,4)}
 ctx.fillStyle='#ffd479';ctx.font='bold 22px system-ui';ctx.fillText('GOAL ★',945,165);
 const avatar=(x,y,name,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,26,42);ctx.fillStyle='#fff';ctx.font='14px system-ui';ctx.textAlign='center';ctx.fillText(name,x+13,y-8);ctx.textAlign='left'};
 for(const p of others)avatar(p.x,p.y,p.name,'#f69c67');avatar(pos.x,pos.y,$('name').value,'#73e8ce');
 if(t-lastSend>100){lastSend=t;api('move',{...session,x:pos.x,y:pos.y}).catch(()=>{})}
}
requestAnimationFrame(frame)}requestAnimationFrame(frame);
action('adminOpen',async()=>{$('admin').hidden=!$('admin').hidden});
async function adminApi(path,data={}){return api('admin/'+path,{...data,token:adminToken})}
function item(parent,label){const d=document.createElement('div');d.className='item';const s=document.createElement('span');s.textContent=label;d.append(s);parent.append(d);return d}
function btn(parent,label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=async()=>{try{await fn()}catch(e){status(e.message)}};parent.append(b)}
async function refresh(){const s=await adminApi('state');$('adminContent').hidden=false;$('hosting').checked=s.config.hosting;$('defaultLimit').value=s.config.limit??0;
 $('rooms').replaceChildren();$('requests').replaceChildren();
 for(const r of s.rooms){const d=item($('rooms'),r.code+' · '+r.players.length+'명 · 정원 '+(r.limit??'무제한'));const input=document.createElement('input');input.type='number';input.min=0;input.max=50;input.value=r.limit??0;d.append(input);btn(d,'변경',async()=>{await adminApi('limit',{code:r.code,limit:Number(input.value)===0?null:Number(input.value)});await refresh()})}
 if(!s.requests.length)$('requests').textContent='요청이 없습니다';
 for(const q of s.requests){const d=item($('requests'),q.code+' · '+(q.limit??'무제한')+' 요청');for(const approve of [true,false])btn(d,approve?'승인':'거절',async()=>{await adminApi('resolve',{id:q.id,approve});await refresh()})}
}
action('loadAdmin',async()=>{adminToken=$('token').value;await refresh();status('관리자 인증 완료')});
action('refresh',refresh);
action('saveConfig',async()=>{const n=Number($('defaultLimit').value);await adminApi('config',{hosting:$('hosting').checked,limit:n===0?null:n});await refresh();status('설정을 저장했습니다')});
