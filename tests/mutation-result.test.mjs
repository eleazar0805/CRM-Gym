import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { mutationError } from '../src/lib/mutation-result.ts';
const id='00000000-0000-4000-8000-000000000001';
for (const [method, operation] of [
  ['PATCH', q=>q.update({status:'Completed'}).eq('id',id)],
  ['DELETE', q=>q.delete().eq('id',id)],
  ['POST', q=>q.insert({title:'Synthetic'})],
]) {
  for(const [name, status, body, expected] of [
    ['permitted',200,[{id}],null],
    ['zero rows (RLS or missing)',200,[],/No se pudo confirmar/],
    ['server error',403,{message:'permission denied',code:'42501'},/permission denied/],
    ['multiple rows',200,[{id},{id:'other'}],/multiple|rows|JSON object/i],
  ]) {
    test(`${method}: ${name}`,async()=>{
      let calls=0;
      const client=createClient('https://example.invalid','synthetic',{
        auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
        global:{fetch:async(url, init)=>{
          calls++;
          assert.equal(init.method,method);
          assert.equal(new URL(url).searchParams.get('select'),'id');
          assert.match(new Headers(init.headers).get('prefer')??'',/return=representation/);
          return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
        }},
      });
      const result=await operation(client.from('tasks')).select('id').maybeSingle();
      assert.equal(calls,1);
      if(expected===null) assert.equal(mutationError(result),null); else assert.match(mutationError(result),expected);
    });
  }
}
