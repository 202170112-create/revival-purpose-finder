<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Imported application
- Preserve the target TanStack bootstrap and pinned framework versions when importing source so routing and hosting remain compatible.
- Keep production hiring data and access decisions in Lovable Cloud; memory-only stores may be used solely by isolated tests because workers are stateless.
- Preserve public applicant and recovery URLs during migration because existing links may be in use.
- Staff (admin/HR) roles come only from `public.staff_email_roles`, applied server-side in `reconcile_verified_identity` on each load.
- The home route must render nothing staff-only until the workspace snapshot has loaded, so applicants never see the dashboard.
- Staff emails get roles on every sign-in method (password or Google). A BEFORE INSERT trigger on auth.users blocks self password sign-ups for staff emails unless `staff_email_roles.allow_password_signup` is set (one-shot, set only by the admin's initial-password server fn), because email sign-ups are auto-confirmed and can't prove mailbox ownership.
