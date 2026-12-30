-- Candidate for PR #2 prototype only. Not a deployable migration.
-- Requires the reviewed role and UUID assignment model; no legacy backfill.
alter table public.time_entries add column task_id uuid references public.tasks(id);
alter table public.materials add column task_id uuid references public.tasks(id);
create index time_entries_task_idx on public.time_entries(task_id);
create index materials_task_idx on public.materials(task_id);

create function private.technician_task(task uuid) returns uuid
language sql stable security definer set search_path='' as $$
 select t.company_id from public.tasks t
 where t.id=task and t.assignee_id=auth.uid()
 and private.current_role()='Technician'
 and private.can_see_company(t.company_id)
$$;
revoke all on function private.technician_task(uuid) from public, anon, authenticated;

-- Keep original request payload independent of administrator corrections to billing rows.
create table private.task_record_requests (
 actor uuid not null, kind text not null, request_id uuid not null,
 task_id uuid not null, payload jsonb not null, result_id uuid not null,
 primary key(actor,kind,request_id)
);
revoke all on private.task_record_requests from public, anon, authenticated;

create function public.record_task_time(task uuid, hours numeric, work_type text, request_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare c uuid; result uuid; original jsonb; requested jsonb;
begin
 c := private.technician_task(task);
 if c is null or request_id is null or hours is null or hours < 0.01 or hours > 24 or length(work_type)>120 then
  raise exception 'permission denied or invalid input' using errcode='42501';
 end if;
 requested := jsonb_build_array(task,hours,work_type);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text || ':time:' || request_id::text,0));
 c := private.technician_task(task);
 if c is null then raise exception 'permission denied' using errcode='42501'; end if;
 select r.result_id,r.payload into result,original from private.task_record_requests r
 where r.actor=auth.uid() and r.kind='time' and r.request_id=record_task_time.request_id;
 if found then
  if original is distinct from requested then raise exception 'request key already used' using errcode='23505'; end if;
  return result;
 end if;
 insert into public.time_entries(task_id,company_id,company_name,technician,hours,work_type,created_by)
 select task,c,co.name,coalesce(nullif(p.full_name,''),p.id::text),hours,work_type,auth.uid()
 from public.companies co join public.profiles p on p.id=auth.uid() where co.id=c
 returning id into result;
 insert into private.task_record_requests values(auth.uid(),'time',request_id,task,requested,result);
 return result;
end $$;

create function public.record_task_material(task uuid, material_name text, quantity numeric, request_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare c uuid; result uuid; original jsonb; requested jsonb;
begin
 c := private.technician_task(task);
 if c is null or request_id is null or material_name is null or btrim(material_name)='' or length(material_name)>200 or quantity is null or quantity<0.01 or quantity>99999999 then
  raise exception 'permission denied or invalid input' using errcode='42501';
 end if;
 requested := jsonb_build_array(task,material_name,quantity);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text || ':material:' || request_id::text,0));
 c := private.technician_task(task);
 if c is null then raise exception 'permission denied' using errcode='42501'; end if;
 select r.result_id,r.payload into result,original from private.task_record_requests r
 where r.actor=auth.uid() and r.kind='material' and r.request_id=record_task_material.request_id;
 if found then
  if original is distinct from requested then raise exception 'request key already used' using errcode='23505'; end if;
  return result;
 end if;
 insert into public.materials(task_id,company_id,company_name,material_name,quantity,created_by)
 select task,c,co.name,material_name,quantity,auth.uid()
 from public.companies co where co.id=c
 returning id into result;
 insert into private.task_record_requests values(auth.uid(),'material',request_id,task,requested,result);
 return result;
end $$;

-- Existing financial rows remain inaccessible by direct table access.
-- No price, supplier, billing state or notes returned through these projections.
create function public.my_task_time(task uuid)
returns table(id uuid, entry_date date, hours numeric, work_type text)
language sql stable security definer set search_path='' as $$
 select e.id,e.entry_date,e.hours,e.work_type from public.time_entries e
 where e.task_id=task and e.company_id=private.technician_task(task) and e.created_by=auth.uid()
$$;
create function public.my_task_materials(task uuid)
returns table(id uuid, used_at date, material_name text, quantity numeric)
language sql stable security definer set search_path='' as $$
 select m.id,m.used_at,m.material_name,m.quantity from public.materials m
 where m.task_id=task and m.company_id=private.technician_task(task) and m.created_by=auth.uid()
$$;
revoke all on function public.record_task_time(uuid,numeric,text,uuid),public.record_task_material(uuid,text,numeric,uuid),public.my_task_time(uuid),public.my_task_materials(uuid) from public, anon;
grant execute on function public.record_task_time(uuid,numeric,text,uuid),public.record_task_material(uuid,text,numeric,uuid),public.my_task_time(uuid),public.my_task_materials(uuid) to authenticated;
