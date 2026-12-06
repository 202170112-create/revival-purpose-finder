CREATE OR REPLACE FUNCTION public.reconcile_verified_identity() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u auth.users; m public.migration_identities; s public.staff_email_roles; trusted boolean;
BEGIN
  SELECT * INTO u FROM auth.users WHERE id=auth.uid() AND email_confirmed_at IS NOT NULL;
  IF u.id IS NULL THEN RAISE EXCEPTION 'Verified email required'; END IF;
  SELECT * INTO m FROM public.migration_identities WHERE lower(email)=lower(u.email) FOR UPDATE;
  IF m.original_user_id IS NOT NULL AND m.linked_at IS NULL AND (m.auth_user_id IS NULL OR m.auth_user_id=u.id) THEN
    UPDATE public.migration_identities SET auth_user_id=u.id,linked_at=now() WHERE original_user_id=m.original_user_id;
    UPDATE public.profiles SET full_name=COALESCE(m.profile_data->>'full_name',full_name),avatar_url=COALESCE(m.profile_data->>'avatar_url',avatar_url),job_title=COALESCE(m.profile_data->>'job_title',job_title) WHERE id=u.id;
    UPDATE public.candidates SET user_id=u.id WHERE user_id::text=m.original_user_id;
    UPDATE public.analyses SET user_id=u.id WHERE user_id::text=m.original_user_id;
    UPDATE public.applications SET applicant_user_id=u.id WHERE applicant_user_id::text=m.original_user_id;
    UPDATE public.policy_versions SET changed_by=u.id WHERE changed_by::text=m.original_user_id;
    UPDATE public.audit_logs SET actor_user_id=u.id WHERE actor_user_id::text=m.original_user_id;
  END IF;
  SELECT * INTO s FROM public.staff_email_roles WHERE email=lower(u.email);
  trusted := EXISTS(SELECT 1 FROM auth.identities WHERE user_id=u.id AND provider='google' AND lower(identity_data->>'email')=lower(u.email));
  IF s.email IS NOT NULL AND trusted THEN
    DELETE FROM public.user_roles WHERE user_id=u.id AND role<>s.role;
    INSERT INTO public.user_roles(user_id,role) VALUES(u.id,s.role) ON CONFLICT(user_id,role) DO NOTHING;
    INSERT INTO public.company_memberships(company_id,user_id,role) VALUES(s.company_id,u.id,s.role) ON CONFLICT(user_id) DO UPDATE SET company_id=excluded.company_id,role=excluded.role;
    IF s.role='system_admin' THEN
      UPDATE public.app_settings SET value=true WHERE key='admin_bootstrap_done';
      UPDATE public.companies SET owner_user_id=u.id WHERE id=s.company_id AND (owner_user_id IS NULL OR NOT public.has_role(owner_user_id,'system_admin'));
    END IF;
  ELSE
    DELETE FROM public.user_roles WHERE user_id=u.id;
    DELETE FROM public.company_memberships WHERE user_id=u.id;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.reconcile_verified_identity() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.reconcile_verified_identity() TO authenticated;

CREATE OR REPLACE FUNCTION public.block_staff_password_signup() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF COALESCE(NEW.raw_app_meta_data->>'provider','email')='email'
     AND EXISTS(SELECT 1 FROM public.staff_email_roles WHERE email=lower(NEW.email)) THEN
    RAISE EXCEPTION 'STAFF_GOOGLE_REQUIRED';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.block_staff_password_signup() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS block_staff_password_signup ON auth.users;
CREATE TRIGGER block_staff_password_signup BEFORE INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.block_staff_password_signup();