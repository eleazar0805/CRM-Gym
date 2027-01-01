import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";

// Run after building with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:39741 and a fixture key.
const user = { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", email: "fixture@example.invalid", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const expires = Math.floor(Date.now()/1000) + 3600;
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const token = [b64({alg:"HS256",typ:"JWT"}), b64({sub:user.id,role:"authenticated",exp:expires}), "synthetic"].join(".");
const requests = [];
const api = createServer((req,res) => {
  const url = new URL(req.url,"http://127.0.0.1");
  res.setHeader("Content-Type","application/json");
  if (url.pathname === "/auth/v1/user") return res.end(JSON.stringify(user));
  if (!url.pathname.startsWith("/rest/v1/")) { res.statusCode=404; return res.end("{}"); }
  const table = url.pathname.slice("/rest/v1/".length);
  const field = url.searchParams.get("select");
  if (req.headers.authorization !== "Bearer "+token) { res.statusCode=401;return res.end(JSON.stringify({message:"fixture unauthenticated"})); }
  requests.push({table,field,prefer:req.headers.prefer,limit:url.searchParams.get("limit"),order:url.searchParams.get("order")});
  if (table === "leads") {res.statusCode=403;return res.end(JSON.stringify({message:"fixture failure",code:"42501"}));}
  let values = [], count = 0;
  if (table === "opportunities" && field === "stage") { values=["Nuevo lead","Nuevo lead"];count=501; }
  if (table === "opportunities" && field === "service") { values=["Servicio fixture","Servicio fixture"];count=2; }
  if (table === "companies" && field === "status") { values=["Cliente activo",null];count=null; }
  if (table === "maintenance_plans") { values=[];count=10; }
  if (table === "time_entries" && field === "technician") { values=["Técnico fixture"];count=1; }
  res.setHeader("Content-Range",values.length ? `0-${values.length-1}/${count===null?"*":count}` : `*/${count===null?"*":count}`);
  return res.end(JSON.stringify(values.map(value=>({[field]:value}))));
});
api.listen(39741,"127.0.0.1"); await once(api,"listening");
const probe=createServer();probe.listen(0,"127.0.0.1");await once(probe,"listening");
const port=probe.address().port;await new Promise(r=>probe.close(r));
const env={...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:39741",NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture-anon-key",NEXT_TELEMETRY_DISABLED:"1"};
const child=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(port)],{env,stdio:["ignore","pipe","pipe"]});
let logs="";child.stdout.on("data",c=>logs+=c);child.stderr.on("data",c=>logs+=c);
try {
  const base="http://127.0.0.1:"+port;
  for(let i=0;i<100;i++){try{await fetch(base+"/login");break;}catch{await new Promise(r=>setTimeout(r,200));}}
  const unauth=await fetch(base+"/reports",{redirect:"manual"});assert.equal(unauth.status,307);assert.match(unauth.headers.get("location"),/\/login/);
  const cookie="sb-127-auth-token=base64-"+b64({access_token:token,refresh_token:"fixture-refresh",expires_at:expires,expires_in:3600,token_type:"bearer",user});
  const response=await fetch(base+"/reports",{headers:{cookie},redirect:"manual"});assert.equal(response.status,200,logs);
  const html=await response.text();
  const section=title=>html.match(new RegExp("<h2[^>]*>"+title+"</h2>([\\s\\S]*?)</section>"))?.[1]??"";
  const checks=[
    ["error distinto de vacío",()=>{assert.match(section("Leads por fuente"),/No disponible/);assert.doesNotMatch(section("Leads por fuente"),/Sin registros accesibles|fixture failure/);}],
    ["vacío confirmado",()=>assert.match(section("Empresas por sector"),/Sin registros accesibles/)],
    ["muestra parcial",()=>{const body=section("Oportunidades por fase");assert.match(body,/Muestra de 2 de 501/);assert.match(body,/Nuevo lead/);}],
    ["total verificado",()=>{const body=section("Oportunidades por servicio");assert.match(body,/2 registros accesibles/);assert.match(body,/Servicio fixture/);}],
    ["total desconocido",()=>{const body=section("Empresas por estado");assert.match(body,/Total no verificable/);assert.match(body,/Sin dato/);}],
    ["vacío inconsistente",()=>{const body=section("Mantenimientos por estado");assert.match(body,/Muestra de 0 de 10/);assert.doesNotMatch(body,/Sin registros accesibles/);}],
    ["etiquetas no confunden registros con horas",()=>assert.match(section("Registros de tiempo por técnico"),/Técnico fixture/)],
    ["consulta limitada, ordenada y con total",()=>{assert.equal(requests.length,17);assert.ok(requests.every(q=>q.limit==="500"&&q.order==="created_at.desc,id.asc"&&q.prefer?.includes("count=exact")),JSON.stringify(requests));}]
  ];
  let failures=0;for(const [name,check] of checks){try{check();console.log("PASS",name);}catch(e){failures++;console.error("FAIL",name,e.message.slice(0,200));}}
  console.log(`${checks.length-failures}/${checks.length} report HTTP checks; unauthenticated redirect PASS`);
  if(failures) process.exitCode=1;
} finally {
  child.kill();api.closeAllConnections();await new Promise(r=>api.close(r));
}
