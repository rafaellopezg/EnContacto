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

## Application rules
- Detail openings use a per-mount event UUID and a tenant-validated RPC; immutable logs are admin-readable only, avoiding cache/prefetch audit inflation.
- Catalog maintenance uses whitelisted admin-only RPCs, preserves linked IDs on archive, and invalidates all dependent queries after changes.
- Administrative catalog listing uses static SECURITY INVOKER queries with an admin check and tenant scope so caller RLS remains authoritative.
- Initial account health is enforced by the account trigger and mirrored by the calculation function and pure tests; the creation day is day zero in Mexico City.
- Use the generated Cloud clients and bearer middleware for authenticated server functions; import the privileged client only inside authorized invitation handlers to keep secrets out of the browser.
- Keep profile fields in `profiles` (with a Spanish read-only `perfiles` view), and roles in `usuario_roles`; distinct tables prevent privilege escalation through profile updates.
- Global tenant administration is separate from organization roles: only rows in `superadministradores` grant P-80 access, and every cross-tenant read or write must call a SECURITY DEFINER function that checks `es_superadmin()`; organization admins never inherit this permission.
- Tenant provisioning creates organization and invitation atomically through `crear_tenant`, with a starter industry created by a database trigger so a new organization can capture its first account.
- Trial access is inclusive through the end date in Mexico City; both `mi_organizacion()` and scheduled email recipient selection must exclude suspended, archived or expired organizations so privileged email reads cannot bypass trial closure.
- Enforce organization boundaries and business permissions in database policies and validation triggers, not just navigation, so direct API requests remain protected.
- Keep protected pages under the pathless `_authenticated` layout and load data through Query-backed server functions; public login, invitation and recovery pages must remain reachable without a prior session.
- All user deactivations and role changes use the transactional `gestionar_usuario` function so account reassignment cannot leave partially deactivated owners.
- Validate ids with `z.guid()`, not `z.uuid()`: demo rows use non-RFC-4122 ids that strict UUID validation rejects.
- Import validation lives in the pure `validarImportacion` (src/lib/cuentas.ts) and runs again on the server before saving, so the preview and the save cannot disagree.
- "Mis cuentas" uses `esMiCuenta`, which mirrors the database `puede_editar_cuenta` rule (titular, respaldo or current coverage in America/Mexico_City); change both together.
- Multi-row captures (interactions, notes, note usage, commitment completion, note validation) go through SECURITY DEFINER RPCs (`registrar_interaccion`, `crear_nota`, `usar_nota`, `cumplir_compromiso`, `validar_nota`) that check permissions themselves; they set `contacto.sistema` so `validar_registro` skips the owner-only edit rule for the system updates they make (last contact, posture, states).
- Overdue commitments: `estadoCompromiso` (src/lib/conocimiento.ts) and the `actualizar_vencidos` RPC (called on reads, no cron available) both mean "pending and limit date before today in America/Mexico_City"; change both together.
- Transaction transitions and the required reason are enforced in the `validar_transaccion` trigger and mirrored by `errorTransaccion` for UI messages.
- Storage paths are `<org>/<cuenta_id>/...` (or `<org>/notas/...`) because the storage insert policy checks the second folder against the executive's portfolio.
- Account health is authoritative in database triggers and recalculated daily; pure health rules mirror it only for tests, never overwrite database health from UI.
- Dashboard server functions authorize director/admin and query with the caller's RLS client; account exposure never aggregates by employee.
- Home and daily emails share cargarRazones; service reads scope the portfolio by profile organization, and sent reason keys are independent of viewed keys.
- Home reason filtering uses the pure filtrarRazones helper and the visit's new-key set so automatic viewed tracking cannot remove newly shown notes mid-visit.
- Note operational state is stored in notas.estado separately from archival and risk state; home filters it through filtrarRazones without filtering non-note reasons.
- Scheduled email routes verify authenticateCronRequest before dynamically loading the privileged client; successful sends alone enter envios_resumen, with daily provider idempotency keys.
- Screen numbers for documentation live in `pantallas` (src/lib/pantallas.ts), keyed by route id; every new route gets a new, never-reused number.
- Interactions and commitments show a per-row `folio` (I-n / C-n) identity column as their visible ID; edits go through RLS updates (author or director/admin), and editing a commitment's date recomputes pendiente/vencido.
- Standalone commitments (without interaction) insert directly into `compromisos` via `crearCompromiso`; the `puede_escribir` insert policy enforces permissions. The org-wide list is `listCompromisos` (P-35).
- Entity detail screens are read-only summaries (cuenta P-22, persona P-32); editing always opens a separate route (P-23, P-33) whose loader redirects to the detail when the caller lacks edit permission, so a form never renders mixed with the query view.
- The openings log (P-64) sorts on the server through a whitelisted column enum and exports CSV from the same filtered, sorted query (capped at 5,000 rows), so the file always matches what the administrator sees.
- AI is opt-in per tenant: RPCs lock monthly reservations before inference; only trusted server accounting finalizes usage. Prompts/audio stay out of audit logs; suggestions require review. This prevents concurrent quota bypass and fabricated billing.
- Tenant AI reads reuse consultar_control_ia; only superadmins change quotas or grants; org admins only toggle their own IA.
- Account questionnaire template questions store their activity as a text prefix (`Retener:`, `Continuidad:`, `Crecer:`, `Recuperar:`), supplier questions (`origen='proveedor'`) their area (`Dependencia:`, `Desempeño:`, `Riesgo:`, `Negociación:`, `Desarrollo:`), and person questions their topic (`Poder:`, `Resultados:`, `Motivación:`, `Relación:`, `Trato:`, `Trayectoria:`), split for display by `separarActividad`; `plantillaDeRelacion` picks the account template from the relation key (Cliente or custom: client questions; Proveedor: supplier questions; Otros: none), and answers to archived questions stay visible read-only through `respuestasAnteriores`.
