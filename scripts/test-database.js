import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createApp } from '../server/app.js';
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});let server,id;
try{
 await pool.query(await readFile(new URL('../db/migrations/001_create_vehicles.sql',import.meta.url),'utf8'));
 server=createApp(pool).listen(0);await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject);});
 const base='http://127.0.0.1:'+server.address().port;
 let r=await fetch(base+'/api/health');assert.equal(r.status,200);console.log('PASS: API health and database connection');
 r=await fetch(base+'/api/vehicles');assert.equal(r.status,200);assert.ok(Array.isArray((await r.json()).data));console.log('PASS: API GET vehicles');
 r=await fetch(base+'/api/vehicles',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({plateNumber:'API-'+crypto.randomUUID().slice(0,8),name:'API test car',odometerKm:12000})});assert.equal(r.status,201);let body=await r.json();id=body.data.id;console.log('PASS: API POST vehicle');
 r=await fetch(base+'/api/vehicles/'+id,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({name:'Updated API car',status:'maintenance',odometerKm:12100})});assert.equal(r.status,200);body=await r.json();assert.equal(body.data.name,'Updated API car');assert.equal(Number(body.data.odometerKm),12100);console.log('PASS: API PATCH vehicle');
 r=await fetch(base+'/api/vehicles/'+id,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({status:'archived'})});assert.equal(r.status,200);r=await fetch(base+'/api/vehicles');assert.ok(!(await r.json()).data.some(v=>v.id===id));r=await fetch(base+'/api/vehicles?includeArchived=true');body=await r.json();assert.ok(body.data.some(v=>v.id===id));const archived=body.data.find(v=>v.id===id);assert.equal(archived.status,'archived');assert.ok(archived.archivedAt);console.log('PASS: API archive and history retrieval with archive timestamp');
 r=await fetch(base+'/api/vehicles?includeArchived=false');assert.ok(!(await r.json()).data.some(v=>v.id===id));console.log('PASS: archived vehicle excluded from active fleet');
 r=await fetch(base+'/api/vehicles',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({plateNumber:'',name:'invalid'})});assert.equal(r.status,400);console.log('PASS: API input validation');console.log('API AND POSTGRESQL TESTS PASSED');
}catch(e){console.error('API INTEGRATION TESTS FAILED',e);process.exitCode=1;}finally{if(id)await pool.query('DELETE FROM vehicles WHERE id=$1',[id]);if(server)await new Promise(resolve=>server.close(resolve));await pool.end();}
