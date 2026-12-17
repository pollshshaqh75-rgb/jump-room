import http from 'node:http';
import {randomBytes, timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'public');
const token=()=>randomBytes(24).toString('hex');
const rooms=new Map(), requests=new Map();
let config={limit:1,hosting:true};
const admin=process.env.ADMIN_TOKEN || '';
const equal=(a,b)=>typeof a==='string' && !!b && Buffer.byteLength(a)===Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a),Buffer.from(b));
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
function fail(message,status=400){throw Object.assign(new Error(message),{status})}
async function body(req){let s='';for await(const c of req){s+=c;if(s.length>8192)fail('요청이 너무 큽니다',413)}try{return JSON.parse(s||'{}')}catch{fail('잘못된 요청')}}
function snapshot(r){return {code:r.code,limit:r.limit,players:[...r.players.values()].map(({id,name,x,y,won})=>({id,name,x,y,won}))}}
function broadcast(r){const msg='data: '+JSON.stringify(snapshot(r))+'\n\n';for(const stream of r.streams)stream.write(msg)}
function room(code){const r=rooms.get(String(code));if(!r)fail('방을 찾을 수 없습니다',404);return r}
function player(r,key){const p=r.players.get(key);if(!p)fail('입장 정보가 만료되었습니다',401);return p}
function add(r,name){const key=token();const p={id:randomBytes(5).toString('hex'),name:String(name||'플레이어').trim().slice(0,16)||'플레이어',x:35,y:420,won:false,last:Date.now()};r.players.set(key,p);return {key,id:p.id}}
function limit(v){if(v===null)return null; if(!Number.isInteger(v)||v<1||v>50)fail('제한은 1~50 또는 무제한입니다');return v}
const platforms=[{x:0,y:470,w:150},{x:195,y:405,w:105},{x:345,y:340,w:105},{x:495,y:390,w:100},{x:635,y:315,w:105},{x:780,y:250,w:120},{x:930,y:185,w:130}];
const server=http.createServer(async(req,res)=>{try{
const u=new URL(req.url,'http://localhost');
if(u.pathname==='/api/events'&&req.method==='GET'){
 const r=room(u.searchParams.get('room'));const p=player(r,u.searchParams.get('key'));
 res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive','X-Accel-Buffering':'no'});
 r.streams.add(res);p.connections=(p.connections||0)+1;res.write('data: '+JSON.stringify(snapshot(r))+'\n\n');
 req.on('close',()=>{r.streams.delete(res);p.connections--;p.last=Date.now()});return
}
if(u.pathname.startsWith('/api/')&&req.method==='POST'){
const b=await body(req);
if(u.pathname==='/api/create'){
 if(!config.hosting)fail('방 만들기가 중지되었습니다');if(rooms.size>=300)fail('방 수가 가득 찼습니다');
 let code;do{code=String(100000+Math.floor(Math.random()*900000))}while(rooms.has(code));
 const r={code,limit:config.limit,players:new Map(),streams:new Set(),created:Date.now()};rooms.set(code,r);
 return json(res,200,{code,...add(r,b.name)});
}
if(u.pathname==='/api/join'){const r=room(b.code);if(r.limit!==null&&r.players.size>=r.limit)fail('방 정원이 가득 찼습니다. 제한 확장을 요청하세요',409);if(r.players.size>=50)fail('서버 안전 정원에 도달했습니다',409);const entry=add(r,b.name);broadcast(r);return json(res,200,{code:r.code,...entry})}
if(u.pathname==='/api/move'){const r=room(b.code),p=player(r,b.key);if(!Number.isFinite(b.x)||!Number.isFinite(b.y))fail('좌표 오류');p.x=Math.max(0,Math.min(1036,b.x));p.y=Math.max(0,Math.min(500,b.y));p.won=p.x>=970&&p.y<185;p.last=Date.now();broadcast(r);return json(res,200,{ok:true})}
if(u.pathname==='/api/leave'){const r=room(b.code);player(r,b.key);r.players.delete(b.key);broadcast(r);return json(res,200,{ok:true})}
if(u.pathname==='/api/request'){const r=room(b.code);player(r,b.key);const v=limit(b.limit);const id=token();requests.set(id,{id,code:r.code,limit:v,time:Date.now()});return json(res,200,{ok:true})}
if(u.pathname.startsWith('/api/admin')){
 if(!admin)fail('서버 ADMIN_TOKEN 설정이 필요합니다',503);
 if(!equal(b.token,admin))fail('관리자 인증 실패',403);
 if(u.pathname==='/api/admin/state')return json(res,200,{config,rooms:[...rooms.values()].map(snapshot),requests:[...requests.values()]});
 if(u.pathname==='/api/admin/config'){if(typeof b.hosting==='boolean')config.hosting=b.hosting;if('limit'in b)config.limit=limit(b.limit);return json(res,200,{config})}
 if(u.pathname==='/api/admin/limit'){const r=room(b.code);r.limit=limit(b.limit);broadcast(r);return json(res,200,{ok:true})}
 if(u.pathname==='/api/admin/resolve'){const q=requests.get(b.id);if(!q)fail('요청 없음');if(b.approve){const r=room(q.code);r.limit=q.limit;broadcast(r)}requests.delete(b.id);return json(res,200,{ok:true})}
}
return json(res,404,{error:'없는 API'})
}
if(req.method!=='GET')return json(res,405,{error:'허용되지 않음'});
const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css','/qr.js':'qr.js'};
const file=files[u.pathname];if(!file)return json(res,404,{error:'없는 페이지'});
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8'};
res.writeHead(200,{'Content-Type':types[file.split('.').pop()],'X-Content-Type-Options':'nosniff'});res.end(await readFile(path.join(root,file)));
}catch(e){if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'서버 오류'});else res.end()}});
setInterval(()=>{const now=Date.now();for(const [code,r] of rooms){for(const [k,p] of r.players)if(!p.connections&&now-p.last>120000)r.players.delete(k);if(!r.players.size)rooms.delete(code);else broadcast(r)}for(const [id,q] of requests)if(!rooms.has(q.code)||now-q.time>86400000)requests.delete(id)},30000).unref();
server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('Jump Room listening',server.address().port));
export {server};
