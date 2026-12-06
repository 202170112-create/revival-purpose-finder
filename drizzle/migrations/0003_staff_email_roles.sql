CREATE TABLE public.staff_email_roles (email text PRIMARY KEY, company_id text NOT NULL DEFAULT 'comp-nukhba' REFERENCES public.companies(id) ON DELETE CASCADE, role public.app_role NOT NULL CHECK (role IN ('system_admin','hr_admin')), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.staff_email_roles TO authenticated; GRANT ALL ON public.staff_email_roles TO service_role;
ALTER TABLE public.staff_email_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY staff_emails_read ON public.staff_email_roles FOR SELECT TO authenticated USING (public.has_company_role((select auth.uid()), company_id, ARRAY['system_admin']::public.app_role[]));
INSERT INTO public.staff_email_roles(email, company_id, role) VALUES ('ebraheemadel@gmail.com','comp-nukhba','system_admin'), ('mohammed@gmail.com','comp-nukhba','hr_admin');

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
  trusted := EXISTS(SELECT 1 FROM auth.identities WHERE user_id=u.id AND provider='google' AND lower(identity_data->>'email')=lower(u.email))
             AND NOT EXISTS(SELECT 1 FROM auth.identities WHERE user_id=u.id AND provider='email');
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

CREATE OR REPLACE FUNCTION public.assign_company_role(_company_id text,_email text,_role public.app_role) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.profiles; target public.profiles; e text := lower(trim(_email));
BEGIN
  IF NOT public.has_role(auth.uid(),'system_admin') OR NOT public.has_company_role(auth.uid(),_company_id,ARRAY['system_admin']::public.app_role[]) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF e = '' OR position('@' in e) = 0 THEN RAISE EXCEPTION 'Invalid email'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('nukhba-role-assignment'));
  SELECT * INTO p FROM public.profiles WHERE id=auth.uid();
  IF _role IN ('system_admin','hr_admin') THEN
    INSERT INTO public.staff_email_roles(email,company_id,role) VALUES(e,_company_id,_role) ON CONFLICT(email) DO UPDATE SET company_id=excluded.company_id,role=excluded.role;
  ELSE
    IF EXISTS(SELECT 1 FROM public.staff_email_roles WHERE email=e AND role='system_admin') AND (SELECT count(*) FROM public.staff_email_roles WHERE role='system_admin')<=1 THEN RAISE EXCEPTION 'Cannot remove last administrator'; END IF;
    DELETE FROM public.staff_email_roles WHERE email=e;
    SELECT * INTO target FROM public.profiles WHERE lower(email)=e;
    IF target.id IS NOT NULL THEN DELETE FROM public.user_roles WHERE user_id=target.id; DELETE FROM public.company_memberships WHERE user_id=target.id; END IF;
  END IF;
  INSERT INTO public.audit_logs(id,company_id,actor_user_id,actor_name,actor_email,actor_role,action,target_label,details) VALUES(gen_random_uuid()::text,_company_id,auth.uid(),p.full_name,p.email,'system_admin','edit',e,'Assign role: '||_role::text);
  RETURN 'pending';
END $$;
REVOKE EXECUTE ON FUNCTION public.assign_company_role(text,text,public.app_role) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.assign_company_role(text,text,public.app_role) TO authenticated;