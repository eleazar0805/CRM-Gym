// Node 24, npm ci, then build: NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:39999 NEXT_PUBLIC_SUPABASE_ANON_KEY=fixture-anon-key NEXT_TELEMETRY_DISABLED=1 npm run build
// Run node tests/dashboard-smoke.mjs with port 39999 free. No external service.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { formatRecordCount } from "../src/lib/dashboard-count.ts";

assert.deepEqual(formatRecordCount({ count: 28, error: null }), { value: "28", detail: "Total accesible" });
assert.equal(formatRecordCount({ count: 0, error: null }).value, "0");
assert.equal(formatRecordCount({ count: null, error: null }).value, "—");
assert.equal(formatRecordCount({ count: 7, error: new Error() }).value, "—");
assert.equal(formatRecordCount({ count: NaN, error: null }).value, "—");

const user = { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", email: "fixture@example.invalid", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const expires = Math.floor(Date.now()/1000) + 3600;
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const token = [b64({alg:"HS256",typ:"JWT"}), b64({sub:user.id,role:"authenticated",exp:expires}), "synthetic"].join(".");
let count = 28;
const queries = [];
const api = createServer((req,res) => {
  const path = new URL(req.url,"http://127.0.0.1").pathname;
  res.setHeader("Content-Type","application/json");
  if (path === "/auth/v1/user") return res.end(JSON.stringify(user));
  if (path === "/rest/v1/companies") {
    queries.push({method:req.method, path});
    if (count === null) { res.statusCode=403; return res.end(); }
    res.setHeader("Content-Range",count === 0 ? "*/0" : "0-"+(count-1)+"/"+count);
    return res.end();
  }
  queries.push({method:req.method,path});
  res.statusCode=404;
  res.end("{}");
});
api.listen(39999,"127.0.0.1"); await once(api,"listening");
const probe = createServer(); probe.listen(0,"127.0.0.1"); await once(probe,"listening");
const appPort=probe.address().port; await new Promise(resolve=>probe.close(resolve));
const env={...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture-anon-key",NEXT_TELEMETRY_DISABLED:"1"};
const child=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(appPort)],{env,stdio:["ignore","pipe","pipe"]});
let logs=""; child.stdout.on("data",chunk=>logs+=chunk); child.stderr.on("data",chunk=>logs+=chunk);
try {
  const url="http://127.0.0.1:"+appPort;
  for(let i=0;i<100;i++){try{await fetch(url+"/login");break;}catch{await new Promise(r=>setTimeout(r,200));}}
  const unauth=await fetch(url+"/dashboard",{redirect:"manual"});
  assert.equal(unauth.status,307);
  assert.match(unauth.headers.get("location"),/\/login/);
  const cookie="sb-127-auth-token=base64-"+b64({access_token:token,refresh_token:"fixture-refresh",expires_at:expires,expires_in:3600,token_type:"bearer",user});
  for (const [fixture, expected] of [[28,"28"],[0,"0"],[null,"—"]]){
    count=fixture;
    const response=await fetch(url+"/dashboard",{headers:{cookie},redirect:"manual"});
    assert.equal(response.status,200,logs);
    const html=await response.text();
    assert.match(html,/fixture@example\.invalid/);
    assert.match(html,/Sesión iniciada/);
    assert.doesNotMatch(html,/>Admin<|Admin IronPulse|Jiu-Jitsu|lun, 06 jul|Reservas hoy/);
    assert.match(html,/Clientes · registros/);
    assert.ok(html.includes('>'+expected+'</span>'),"Expected "+expected+" in dashboard");
    assert.ok(html.includes(fixture===null?"No disponible":"Total accesible"));
    assert.match(html,/aún no están conectadas a datos verificables/);
  }
  assert.ok(queries.length>=3,JSON.stringify(queries));
  assert.ok(queries.every(q=>q.path==="/rest/v1/companies" && q.method==="HEAD"),JSON.stringify(queries));
  console.log("5 formatting assertions; 3 authenticated dashboard HTTP cases; unauthenticated redirect; no quotes/projects requests: PASS");
} finally {
  child.kill();
  api.closeAllConnections();
  await new Promise(resolve=>api.close(resolve));
}
