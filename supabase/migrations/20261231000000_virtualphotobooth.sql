-- Run only in the new Virtual Photobooth Supabase project (not the LDP project).
begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.vp_settings (
  id integer primary key check (id = 1),
  content jsonb not null
);
insert into public.vp_settings values (1, '{
  "title":"Satu hari,","highlight":"seribu cerita.",
  "description":"Kumpulkan foto, video, dan ucapan dari setiap tamu dalam satu buku kenangan digital. Cukup pindai QR, tanpa perlu aplikasi.",
  "whatsapp":"","prices":[200000,275000,350000,475000],"booking":true
}') on conflict do nothing;
create table if not exists public.vp_orders (
  id uuid primary key,
  event uuid not null unique,
  code text not null unique,
  request_id uuid not null unique,
  fingerprint text not null,
  password_hash text not null,
  active boolean not null default true,
  status text not null default 'Menunggu' check (status in ('Menunggu','Dikonfirmasi','Selesai','Dibatalkan')),
  paid bigint not null default 0 check (paid between 0 and 1000000000),
  data jsonb not null,
  cover jsonb not null,
  proof jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.vp_sessions (
  token_hash text primary key,
  account text not null,
  expires timestamptz not null
);
create index if not exists vp_sessions_account on public.vp_sessions(account);
create index if not exists vp_sessions_expires on public.vp_sessions(expires);
create table if not exists public.vp_history (
  id bigint generated always as identity primary key,
  customer uuid not null references public.vp_orders(id),
  recorded timestamptz not null default now(),
  status text not null,
  paid bigint not null
);
create index if not exists vp_history_customer on public.vp_history(customer,id desc);
create table if not exists public.vp_entries (
  event uuid not null references public.vp_orders(event),
  id text not null,
  detail jsonb not null,
  media jsonb,
  bytes bigint not null default 0,
  primary key(event,id)
);
create table if not exists public.vp_limits (
  key text primary key,
  expires timestamptz not null,
  hits integer not null
);
create index if not exists vp_limits_expiry on public.vp_limits(expires);
-- PostgREST is accessible only to the server-side role. No direct anon table/RPC access.
do $$
declare t text;
begin
  foreach t in array array['vp_settings','vp_orders','vp_sessions','vp_history','vp_entries','vp_limits'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;
revoke all on sequence public.vp_history_id_seq from public, anon, authenticated;
grant usage, select on sequence public.vp_history_id_seq to service_role;

create or replace function public.vp_result(s integer, b jsonb default '{"error":true}')
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('status',s,'body',b)
$$;

create or replace function public.vp_password(p text)
returns text language sql volatile set search_path = '' as $$
  select extensions.crypt(encode(extensions.digest(p,'sha256'),'hex'), extensions.gen_salt('bf',11))
$$;
create or replace function public.vp_password_ok(p text, h text)
returns boolean language sql immutable set search_path = '' as $$
  select extensions.crypt(encode(extensions.digest(p,'sha256'),'hex'),h) = h
$$;

create or replace function public.vp_new_session(account_id text, previous_hash text)
returns text language plpgsql set search_path = '' as $$
declare token text := encode(extensions.gen_random_bytes(32),'hex');
begin
  delete from public.vp_sessions where expires <= now() or token_hash = previous_hash;
  insert into public.vp_sessions values (encode(extensions.digest(token,'sha256'),'hex'),account_id,now()+interval '8 hours');
  return token;
end $$;

create or replace function public.vp_order_json(o public.vp_orders)
returns jsonb language sql stable set search_path = '' as $$
  select o.data || jsonb_build_object(
    'id',o.id,'event',o.event,'code',o.code,'time',o.created_at,'proof',o.proof is not null,
    'active',case when o.active then 1 else 0 end,'registered',1,'status',o.status,'paid',o.paid,
    'live',true,'terms','Booking v1.0',
    'history',coalesce((select jsonb_agg(to_jsonb(h) - 'id' - 'customer' order by h.id desc)
      from (select * from public.vp_history where customer=o.id order by id desc limit 30) h),'[]'::jsonb),
    'count',(select count(*) from public.vp_entries where event=o.event),
    'bytes',(select coalesce(sum(bytes),0) from public.vp_entries where event=o.event)
  )
$$;

-- The Edge Function validates form fields, media type and credentials before this RPC.
-- Session and object authorization remain inside the database; row locks serialize
-- duplicate requests, password resets, event closure and guest entry creation.
create or replace function public.vp_dispatch(op text, p jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  actor text;
  old_hash text := coalesce(p->>'session','');
  o public.vp_orders%rowtype;
  cfg jsonb;
  result jsonb;
  token text;
  album jsonb;
  media jsonb;
  locked boolean;
  n integer;
  oid uuid;
  eid uuid;
begin
  select s.account into actor
    from public.vp_sessions s
    where s.token_hash=old_hash and s.expires>now()
      and (s.account='admin' or exists(select 1 from public.vp_orders x where x.id::text=s.account and x.active));
  if op='rate' then
    -- Bounded time bucket, persisted across Edge invocations.
    insert into public.vp_limits(key,expires,hits)
      values (p->>'key',now()+make_interval(secs=>(p->>'seconds')::integer),1)
      on conflict(key) do update set
        hits=case when vp_limits.expires<=now() then 1 else vp_limits.hits+1 end,
        expires=case when vp_limits.expires<=now() then excluded.expires else vp_limits.expires end
    returning hits into n;
    delete from public.vp_limits where expires<now()-interval '1 hour';
    return public.vp_result(case when n>(p->>'max')::integer then 429 else 200 end,'{}');
  end if;
  select content || '{"live":true}'::jsonb into cfg from public.vp_settings where id=1;
  if op='settings' then return public.vp_result(200,cfg); end if;
  if op='login' then
    if p->>'admin'='true' then
      if p->>'adminOk' is distinct from 'true' then return public.vp_result(401); end if;
      token := public.vp_new_session('admin',old_hash);
    else
      select * into o from public.vp_orders where code=upper(trim(p->>'code')) for update;
      if not found then
        perform public.vp_password(p->>'password');
        return public.vp_result(401);
      end if;
      if not o.active or not public.vp_password_ok(p->>'password',o.password_hash) then
        return public.vp_result(401);
      end if;
      token := public.vp_new_session(o.id::text,old_hash);
    end if;
    return public.vp_result(200,'{"ok":true}') || jsonb_build_object('token',token);
  end if;
  if op='logout' then
    delete from public.vp_sessions where token_hash=old_hash;
    return public.vp_result(200,'{"ok":true}') || '{"logout":true}'::jsonb;
  end if;
  if op in ('booking_check','booking_create') then
    perform pg_advisory_xact_lock(hashtextextended('vp:'||(p->>'requestId'),0));
    select * into o from public.vp_orders where request_id=(p->>'requestId')::uuid for update;
    if found then
      if o.fingerprint<>p->>'fingerprint' or not o.active or not public.vp_password_ok(p->>'password',o.password_hash)
        then return public.vp_result(409); end if;
      result := public.vp_result(200, public.vp_order_json(o));
    else
      if not (cfg->>'booking')::boolean or (cfg->'prices'->>((p->'data'->>'pack')::integer))::bigint<>(p->>'price')::bigint
        then return public.vp_result(409); end if;
      if (p->'data'->>'date')::date < (now() at time zone 'Asia/Jakarta')::date then return public.vp_result(422); end if;
      if op='booking_check' then return public.vp_result(202,'{}'); end if;
      oid := gen_random_uuid();
      eid := gen_random_uuid();
      insert into public.vp_orders(id,event,code,request_id,fingerprint,password_hash,data,cover)
        values(oid,eid,'OS-'||upper(substr(oid::text,1,8)),(p->>'requestId')::uuid,p->>'fingerprint',
        public.vp_password(p->>'password'),(p->'data')||jsonb_build_object('price',(p->>'price')::bigint),p->'media')
        returning * into o;
      insert into public.vp_history(customer,status,paid) values(o.id,o.status,o.paid);
      result := public.vp_result(201,public.vp_order_json(o));
    end if;
    if actor is distinct from 'admin' and actor is distinct from o.id::text then
      return result || jsonb_build_object('token',public.vp_new_session(o.id::text,old_hash));
    end if;
    return result;
  end if;
  if op in ('order','proof_check','proof_set') then
    if actor is null then return public.vp_result(403); end if;
    select * into o from public.vp_orders where id=(p->>'id')::uuid for update;
    if not found then return public.vp_result(404); end if;
    if actor<>'admin' and actor<>o.id::text then return public.vp_result(403); end if;
    if op='proof_check' then return public.vp_result(200,'{"ok":true}'); end if;
    if op='proof_set' then
      update public.vp_orders set proof=p->'media' where id=o.id;
      return public.vp_result(200,'{"ok":true}');
    end if;
    if p->>'proof'='true' then
      if o.proof is null then return public.vp_result(404); end if;
      return public.vp_result(200,'{}')||jsonb_build_object('media',o.proof);
    end if;
    return public.vp_result(200,public.vp_order_json(o));
  end if;
  if op in ('event','entry_check','entry_create') then
    select * into o from public.vp_orders where event=(p->>'id')::uuid for update;
    if not found then return public.vp_result(404); end if;
    if op in ('entry_check','entry_create') then
      if o.status<>'Dikonfirmasi' then return public.vp_result(409); end if;
      if op='entry_check' then return public.vp_result(200,'{}'); end if;
      insert into public.vp_entries(event,id,detail,media,bytes)
        values(o.event,p->>'key',p->'detail',nullif(p->'media','null'::jsonb),coalesce((p->'media'->>'bytes')::bigint,0));
      return public.vp_result(201,jsonb_build_object('key',p->>'key'));
    end if;
    if p->>'file'='cover' then return public.vp_result(200,'{}')||jsonb_build_object('media',o.cover); end if;
    locked := coalesce((o.data->>'privateAlbum')::boolean,true) and
      not (coalesce(p->>'owner','false')='true' and (coalesce(actor,'')='admin' or coalesce(actor,'')=o.id::text));
    album := jsonb_build_object('title',concat_ws(' & ',nullif(o.data->>'nick',''),nullif(o.data->>'otherNick','')),
      'date',o.data->>'date','colors',o.data->'colors','cover','/api/event?id='||o.event||'&file=cover',
      'closed',o.status<>'Dikonfirmasi','locked',locked);
    if locked then
      if coalesce(p->>'file','')<>'' then return public.vp_result(403); end if;
      return public.vp_result(200,jsonb_build_object('album',album,'entries','[]'::jsonb));
    end if;
    if coalesce(p->>'file','')<>'' then
      select e.media into media from public.vp_entries e where e.event=o.event and e.id=p->>'file';
      if media is null then return public.vp_result(404); end if;
      return public.vp_result(200,'{}')||jsonb_build_object('media',media);
    end if;
    if p->>'summary'='true' then
      return public.vp_result(200,jsonb_build_object('album',album,'count',(select count(*) from public.vp_entries where event=o.event)));
    end if;
    select coalesce(jsonb_agg(e.detail || jsonb_build_object('id',e.id,'src',
      case when e.media is null then '' else '/api/event?id='||o.event||'&file='||e.id||
      case when p->>'owner'='true' then '&owner=1' else '' end end
      ) order by e.id),'[]'::jsonb) into result
      from (select * from public.vp_entries where event=o.event order by id limit 3000) e;
    return public.vp_result(200,jsonb_build_object('album',album,'entries',result));
  end if;
  if actor is null then return public.vp_result(401); end if;
  if op='dashboard' then
    select coalesce(jsonb_agg(public.vp_order_json(x) order by x.created_at desc),'[]'::jsonb)
      into result from public.vp_orders x where actor='admin' or x.id::text=actor;
    return public.vp_result(200,jsonb_build_object('admin',actor='admin','orders',result,'settings',cfg) ||
      case when actor='admin' then '{"destination":"IDrive e2 (media utama)"}'::jsonb else '{}'::jsonb end);
  end if;
  if actor<>'admin' then return public.vp_result(403); end if;
  if op='settings_set' then
    update public.vp_settings set content=p->'data' where id=1;
    return public.vp_result(200,(p->'data')||'{"live":true}'::jsonb);
  end if;
  if op='customer' then
    select * into o from public.vp_orders where id=(p->'data'->>'id')::uuid for update;
    if not found then return public.vp_result(404); end if;
    update public.vp_orders set
      active=coalesce((p->'data'->>'active')::boolean,active),
      status=coalesce(p->'data'->>'status',status),
      paid=coalesce((p->'data'->>'paid')::bigint,paid),
      password_hash=case when p->'data' ? 'password' then public.vp_password(p->'data'->>'password') else password_hash end
      where id=o.id returning * into o;
    if p->'data' ? 'password' or not o.active then delete from public.vp_sessions where account=o.id::text; end if;
    if p->'data' ? 'status' or p->'data' ? 'paid' then insert into public.vp_history(customer,status,paid) values(o.id,o.status,o.paid); end if;
    return public.vp_result(200,'{"ok":true}');
  end if;
  return public.vp_result(404);
end $$;

revoke all on function public.vp_result(integer,jsonb), public.vp_password(text),
  public.vp_password_ok(text,text), public.vp_new_session(text,text),
  public.vp_order_json(public.vp_orders), public.vp_dispatch(text,jsonb) from public, anon, authenticated;
grant execute on function public.vp_result(integer,jsonb), public.vp_password(text),
  public.vp_password_ok(text,text), public.vp_new_session(text,text),
  public.vp_order_json(public.vp_orders), public.vp_dispatch(text,jsonb) to service_role;
commit;
