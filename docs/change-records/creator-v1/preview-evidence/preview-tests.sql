BEGIN;
SET LOCAL statement_timeout='30s';
DO $$
DECLARE owner_id uuid; payload jsonb; r text; got boolean; n integer;
BEGIN
 SELECT id INTO STRICT owner_id FROM auth.users LIMIT 1;
 IF EXISTS(SELECT 1 FROM public.creator_observation_artifacts) THEN RAISE EXCEPTION 'Expected empty Creator table before fixture testing'; END IF;
 payload:=jsonb_build_object('id',repeat('a',64),'digest',repeat('a',64),'batch',jsonb_build_object('runKey','PREVIEW_TEST_ONLY_20260910'),'snapshot',jsonb_build_object('testOnly',true));
 FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
  EXECUTE format('SET LOCAL ROLE %I',r);
  BEGIN PERFORM 1 FROM public.creator_observation_artifacts; RAISE EXCEPTION 'Unauthorized SELECT accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.creator_observation_artifacts(id,owner_id,revision,run_key,artifact) VALUES(repeat('a',64),owner_id,1,'PREVIEW_TEST_ONLY_20260910',payload); RAISE EXCEPTION 'Unauthorized INSERT accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.append_creator_observation(owner_id,0,payload); RAISE EXCEPTION 'Unauthorized RPC accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RESET ROLE;
 END LOOP;
 SET LOCAL ROLE service_role;
 got:=public.append_creator_observation(owner_id,0,payload);
 IF got IS DISTINCT FROM true THEN RAISE EXCEPTION 'Authorized append failed'; END IF;
 SELECT count(*) INTO n FROM public.creator_observation_artifacts;
 IF n<>1 THEN RAISE EXCEPTION 'Authorized read or atomic insert failed'; END IF;
 got:=public.append_creator_observation(owner_id,0,payload);
 IF got IS DISTINCT FROM false THEN RAISE EXCEPTION 'Stale revision accepted'; END IF;
 BEGIN PERFORM public.append_creator_observation(owner_id,1,payload); RAISE EXCEPTION 'Duplicate accepted'; EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN PERFORM public.append_creator_observation(owner_id,1,'{}'::jsonb); RAISE EXCEPTION 'Invalid payload accepted'; EXCEPTION WHEN not_null_violation OR check_violation THEN NULL; END;
 BEGIN PERFORM public.append_creator_observation(owner_id,1,jsonb_build_object('id',repeat('b',64),'batch',jsonb_build_object('runKey','PREVIEW_INVALID'),'snapshot',null)); RAISE EXCEPTION 'Missing digest accepted'; EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN UPDATE public.creator_observation_artifacts SET run_key='PREVIEW_CHANGED'; RAISE EXCEPTION 'UPDATE accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN DELETE FROM public.creator_observation_artifacts; RAISE EXCEPTION 'DELETE accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 SELECT count(*) INTO n FROM public.creator_observation_artifacts;
 IF n<>1 THEN RAISE EXCEPTION 'Failure left partial rows'; END IF;
 RESET ROLE;
END $$;
SELECT 'PASS: unauthorized roles denied; service append/read; stale revision; duplicate; invalid input; immutability; atomic failure' AS result;
ROLLBACK;
