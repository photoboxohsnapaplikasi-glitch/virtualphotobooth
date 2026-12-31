-- Integration smoke test in the NEW Supabase project after running the migration.
-- Uses fake data and rolls back all changes.
begin;
do $$
declare
  b jsonb;
  first_result jsonb;
  second_result jsonb;
  order_id text;
  event_id text;
  owner_hash text;
  admin_hash text;
  media jsonb := '{"key":"virtualphotobooth/test/fake.jpg","mime":"image/jpeg","bytes":4,"source":"test"}';
begin
  if has_function_privilege('anon','public.vp_dispatch(text,jsonb)','EXECUTE')
    or has_function_privilege('authenticated','public.vp_dispatch(text,jsonb)','EXECUTE')
    or has_table_privilege('anon','public.vp_orders','SELECT') then
    raise exception 'API or private table privilege leaked';
  end if;
  b := jsonb_build_object('requestId',gen_random_uuid(),'fingerprint','qa','password','temporary-test-password',
    'price',200000,'media',media,'data',jsonb_build_object('nick','QA','otherNick','','privateAlbum',true,
    'pack',0,'date','2099-01-01','colors',jsonb_build_array('#000000','#ffffff','#fff000')));
  first_result := public.vp_dispatch('booking_create',b);
  if first_result->>'status'<>'201' then raise exception 'Booking create failed'; end if;
  order_id := first_result->'body'->>'id'; event_id := first_result->'body'->>'event';
  owner_hash := encode(extensions.digest(first_result->>'token','sha256'),'hex');
  second_result := public.vp_dispatch('booking_check',b);
  if second_result->>'status'<>'200' or second_result->'body'->>'id'<>order_id then raise exception 'Duplicate booking'; end if;
  if public.vp_dispatch('entry_check',jsonb_build_object('id',event_id))->>'status'<>'409' then raise exception 'Pending event accepted guest'; end if;
  if public.vp_dispatch('login','{"admin":true,"code":"qa","password":"qa"}')->>'status'<>'401' then raise exception 'Admin check missing'; end if;
  admin_hash := encode(extensions.digest(public.vp_dispatch('login','{"admin":true,"adminOk":true}') ->>'token','sha256'),'hex');
  if public.vp_dispatch('customer',jsonb_build_object('session',owner_hash,'data',jsonb_build_object('id',order_id,'paid',100)))->>'status'<>'403' then raise exception 'Customer changed payment'; end if;
  if public.vp_dispatch('customer',jsonb_build_object('session',admin_hash,'data',jsonb_build_object('id',order_id,'paid',100,'status','Dikonfirmasi')))->>'status'<>'200' then raise exception 'Admin confirmation failed'; end if;
  if public.vp_dispatch('entry_create',jsonb_build_object('id',event_id,'key','1234567890123-11111111-1111-1111-1111-111111111111','detail','{"type":"Foto"}'::jsonb,'media',media))->>'status'<>'201' then raise exception 'Guest entry failed'; end if;
  if public.vp_dispatch('event',jsonb_build_object('id',event_id,'owner',true,'file','1234567890123-11111111-1111-1111-1111-111111111111'))->>'status'<>'403' then raise exception 'Guest can read private media'; end if;
  if public.vp_dispatch('event',jsonb_build_object('id',event_id,'owner',true,'session',owner_hash))->'body'->'entries'->0->>'type'<>'Foto' then raise exception 'Owner gallery unavailable'; end if;
  if public.vp_dispatch('customer',jsonb_build_object('session',admin_hash,'data',jsonb_build_object('id',order_id,'active',false)))->>'status'<>'200' then raise exception 'Suspension failed'; end if;
  if public.vp_dispatch('dashboard',jsonb_build_object('session',owner_hash))->>'status'<>'401' then raise exception 'Suspended session still active'; end if;
end $$;
rollback;
