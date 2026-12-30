import pg from "pg";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {createHmac,randomUUID} from "node:crypto";
import {spawn} from "node:child_process";
const db=new pg.Client({host:"127.0.0.1",port:Number(process.env.TEST_PG_PORT || 39998),user:"fixture_admin",database:"postgres"}); await db.connect();
const A='00000000-0000-4000-8000-000000000001', S='00000000-0000-4000-8000-000000000002', T='00000000-0000-4000-8000-000000000003', U='00000000-0000-4000-8000-000000000004';
const C1='10000000-0000-4000-8000-000000000001', C2='10000000-0000-4000-8000-000000000002';
const K1='20000000-0000-4000-8000-000000000001', K2='20000000-0000-4000-8000-000000000002';
await db.query(`create role gym_authenticator login noinherit; create role anon nologin; grant authenticated,anon to gym_authenticator;
create or replace function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''), nullif(current_setting('request.jwt.claims',true),'')::json->>'sub')::uuid $$;
insert into public.company_technicians values ('${C1}','${T}');`);
await db.query(readFileSync("task-recording-candidate.sql","utf8"));
const secret="synthetic-local-only-key-123456789012345678901234";
const env={...process.env,PGRST_DB_URI:"postgresql://gym_authenticator@127.0.0.1:"+(process.env.TEST_PG_PORT || 39998)+"/postgres",PGRST_DB_SCHEMAS:"public",PGRST_DB_ANON_ROLE:"anon",PGRST_JWT_SECRET:secret,PGRST_SERVER_HOST:"127.0.0.1",PGRST_SERVER_PORT:process.env.TEST_POSTGREST_PORT || "39997"};
const child=spawn("./postgrest",{env,stdio:["ignore","pipe","pipe"]}); let logs="";child.stdout.on("data",c=>logs+=c);child.stderr.on("data",c=>logs+=c);
const token=uid=>{const b=v=>Buffer.from(JSON.stringify(v)).toString("base64url");const payload=b({alg:"HS256",typ:"JWT"})+"."+b({role:"authenticated",sub:uid,exp:Math.floor(Date.now()/1000)+3600});return payload+"."+createHmac("sha256",secret).update(payload).digest("base64url");};
async function request(path,uid,method="GET",body){const headers={Prefer:"return=representation","Content-Type":"application/json"};if(uid)headers.Authorization="Bearer "+token(uid);const r=await fetch("http://127.0.0.1:"+(process.env.TEST_POSTGREST_PORT || 39997)+"/"+path,{method,headers,body:body?JSON.stringify(body):undefined});let j;try{j=await r.json()}catch{j=null}return [r.status,j];}
try {
 for(let i=0;i<60;i++){try{const [status]=await request("companies",T);if(status===200)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 const t=await request("companies?select=id",T);assert.equal(t[0],200,logs+JSON.stringify(t));assert.deepEqual(t[1],[{id:C1}]);
 assert.deepEqual((await request("quotes?select=amount",T))[1],[]);
 assert.deepEqual((await request("billing_reviews?select=total_amount",T))[1],[]);
 assert.deepEqual((await request("materials?select=unit_price",T))[1],[]);
 assert.equal((await request("quotes?select=id,amount",S))[1].length,2);
 assert.deepEqual((await request("companies?select=id",U))[1],[]);
 assert.equal((await request("companies?select=id",A))[1].length,2);
 assert.equal((await request("companies?select=id"))[0],401);
 const bad=await request("tasks?id=eq."+K1,T,"PATCH",{assignee_id:U});assert.ok(bad[0]>=400,JSON.stringify(bad));
 const good=await request("tasks?id=eq."+K1,T,"PATCH",{status:"Completada"});assert.equal(good[0],200,JSON.stringify(good));assert.equal(good[1].length,1);
 const foreign=await request("tasks?id=eq."+K2,T,"PATCH",{status:"Completada"});assert.equal(foreign[0],200);assert.deepEqual(foreign[1],[]);

 const rpc=(name,uid,body)=>request("rpc/"+name,uid,"POST",name.startsWith("record_")?{request_id:randomUUID(),...body}:body);
 const timeBody={task:K1,hours:1.75,work_type:"Synthetic",request_id:randomUUID()};
 const materialBody={task:K1,material_name:"Synthetic material",quantity:2,request_id:randomUUID()};
 const initialTimes=await Promise.all(Array.from({length:5},()=>rpc("record_task_time",T,timeBody))); const goodTime=initialTimes[0]; for(const each of initialTimes) assert.deepEqual(each,goodTime);
 assert.equal(goodTime[0],200,JSON.stringify(goodTime));
 const initialMaterials=await Promise.all(Array.from({length:5},()=>rpc("record_task_material",T,materialBody))); const goodMaterial=initialMaterials[0]; for(const each of initialMaterials) assert.deepEqual(each,goodMaterial);
 assert.equal(goodMaterial[0],200,JSON.stringify(goodMaterial));
 for(const [kind,body,first] of [["record_task_time",timeBody,goodTime],["record_task_material",materialBody,goodMaterial]]){
   const repeats=await Promise.all(Array.from({length:5},()=>rpc(kind,T,body)));
   for(const repeated of repeats) assert.deepEqual(repeated,first,JSON.stringify(repeated));
   const changed=kind==="record_task_time"?{...body,hours:2}:{...body,quantity:3};
   assert.equal((await rpc(kind,T,changed))[0],409);
   assert.ok((await rpc(kind,T,{...body,request_id:null}))[0]>=400);
 }
 const rows=(await rpc("my_task_time",T,{task:K1}));assert.equal(rows[0],200,JSON.stringify(rows)); assert.equal(rows[1].length,1);assert.deepEqual(Object.keys(rows[1][0]).sort(),["entry_date","hours","id","work_type"]);
 const mat=(await rpc("my_task_materials",T,{task:K1}));assert.equal(mat[0],200,JSON.stringify(mat));assert.equal(mat[1].length,1);assert.deepEqual(Object.keys(mat[1][0]).sort(),["id","material_name","quantity","used_at"]);
 for(const uid of [S,U,A,undefined]) assert.ok((await rpc("record_task_time",uid,{task:K1,hours:1,work_type:"test"}))[0]>=400);
 assert.ok((await rpc("record_task_time",T,{task:K2,hours:1,work_type:"test"}))[0]>=400);
 assert.ok((await rpc("record_task_material",T,{task:K2,material_name:"test",quantity:1}))[0]>=400);
 assert.ok((await rpc("record_task_material",T,{task:K1,material_name:"test",quantity:-1}))[0]>=400);
 assert.ok((await rpc("record_task_time",T,{task:K1,hours:0.001,work_type:"test"}))[0]>=400);
 assert.ok((await rpc("record_task_material",T,{task:K1,material_name:"test",quantity:1,unit_price:999}))[0]>=400);
 assert.ok((await rpc("record_task_time",T,{task:K1,hours:1,work_type:"test",created_by:A}))[0]>=400);
 assert.deepEqual((await request("materials?select=unit_price",T))[1],[]);
 assert.deepEqual((await request("time_entries?select=billable_status",T))[1],[]);
 assert.equal((await request("materials?select=unit_price&unit_price=eq.314",A))[1][0].unit_price,314);
 const adminMaterial=await request("materials?id=eq."+goodMaterial[1],A);
 assert.equal(adminMaterial[1][0].created_by,T);assert.equal(adminMaterial[1][0].unit_price,null);assert.equal(adminMaterial[1][0].billable_status,"Pendiente");
 const adminTime=await request("time_entries?id=eq."+goodTime[1],A);assert.equal(adminTime[1][0].created_by,T);assert.equal(adminTime[1][0].billable_status,"Pendiente");
 await db.query("delete from public.company_technicians where technician_id=$1",[T]);
 assert.ok((await rpc("record_task_time",T,timeBody))[0]>=400);
 assert.ok((await rpc("record_task_material",T,materialBody))[0]>=400);
 assert.equal((await rpc("my_task_time",T,{task:K1}))[1].length,0);
 assert.equal((await rpc("my_task_materials",T,{task:K1}))[1].length,0);
 assert.ok((await rpc("record_task_time",T,{task:K1,hours:1,work_type:"test"}))[0]>=400);
 assert.ok((await rpc("record_task_material",T,{task:K1,material_name:"test",quantity:1}))[0]>=400);
 console.log("Task recording candidate: real HTTP assertions passed; author, financial fields, assignment, invalid inputs, revocation");
} finally {
  const exited = new Promise(resolve => child.once("exit",resolve));
  child.kill();
  if(child.exitCode === null && child.signalCode === null) await exited;
  await db.end();
}
