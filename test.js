import test from 'node:test';
import assert from 'node:assert/strict';
process.env.PORT='0';process.env.ADMIN_TOKEN='test-only-token';
const {server}=await import('./server.js');
if(!server.listening)await new Promise(resolve=>server.once('listening',resolve));
const base='http://127.0.0.1:'+server.address().port;
async function call(path,data){const r=await fetch(base+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});return [r.status,await r.json()]}
test('room limit and admin approval',async()=>{
 try{
 const [a,r]=await call('create',{name:'host'});assert.equal(a,200);assert.ok(r.key&&r.id);
 assert.equal((await call('join',{code:r.code,name:'guest'}))[0],409);
 assert.equal((await call('request',{...r,limit:5}))[0],200);
 assert.equal((await call('admin/state',{token:'wrong'}))[0],403);
 const [,s]=await call('admin/state',{token:'test-only-token'});assert.equal(s.requests.length,1);
 assert.equal((await call('admin/resolve',{token:'test-only-token',id:s.requests[0].id,approve:true}))[0],200);
 assert.equal((await call('join',{code:r.code,name:'guest'}))[0],200);
 assert.equal((await fetch(base+'/')).status,200);
 }finally{server.close()}
});
