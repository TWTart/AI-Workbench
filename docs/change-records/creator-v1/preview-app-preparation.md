# Preview app preparation — 2026-09-10

Scope: deployment configuration and existing app verification; no schema/algorithm/business feature changes, real data import, Git push/merge/tag or Production deployment.

Reused cached official Vercel CLI 59.3.0 and existing login; no installation. Project prj_rK9JLH155qv9cYpLFOBBW319lnoE / t-w-t/ai-workbench. Previous latest Preview dpl_933swCDeabTKsZpG3rsLQT6ZyjGF was READY but lacked Creator routes. Existing Preview env names were present and Sensitive; env pull returned blank protected values, which does not imply missing runtime values. Local .env.local remains pointed at original snmxfdcyepgcnlnjrbri and was not reused or uploaded.

Retrieved credentials only from Supabase xaqzeytphjbtzbrdvqbr via authorized CLI into mode-0600 temporary files; validated JWT ref and role for anon/service_role without printing values. Preview has one user, xyangrisheng@gmail.com, with its own UUID different from original local Owner. Used UUID retrieved from Preview for OWNER_USER_ID.

Branch-scoped env attempt rejected by Vercel because feature/creator-center-v1 does not exist on remote Git. No Git push made. Updated only project Preview environment values (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, OWNER_USER_ID); Production env untouched. Credentials passed through stdin, not command-line arguments or chat. No global Auth or database changes.

Explicit deployment --target preview: dpl_JDZ2kohvCiV6a2NsxiPBfSzRK9bM / https://ai-workbench-pkz0thfkg-t-w-t.vercel.app. Dry-run upload manifest excluded .env.local, Git and temporary credential files. BUILDING at initial inspection; not yet an Owner-authenticated acceptance.

Pending: READY build, login/route/API denial checks, user-completed Owner login, Preview Creator read and expected RPC-path acceptance. Prior database role/RPC fixture tests passed and residual rows were zero; do not conflate that with authenticated app end-to-end verification. Actual non-Owner login is not tested by creating extra users.

Sampling: existing FIRST_BATCH.md and first-observation.template.json; fixed IP keyword, latest order, ended 24h window, first 30 videos or truthful shortfall; no fabricated timestamps/history. No real samples imported.

## Deployment readiness update

Vercel inspection confirms READY, target preview, with creator-center and api/creator-center routes present. Official Vercel curl GET attempt to Creator API failed to connect to the deployment host (curl 28); no HTTP status was obtained. Edge opening timed out, so user login and API denial/read acceptance are still pending, not PASS. User should open the exact new deployment /login URL and use the existing Preview Owner account. No credential requested in chat.

Temporary locally retrieved Preview key/Owner/environment files removed after configuration; no secret committed. Real-data import remains paused. Existing local .env.local is unchanged.

## Owner browser acceptance — 2026-09-10

User completed login. Native Edge accessibility observation at the exact Preview /creator-center URL shows protected workbench navigation, logout control, Creator form/JSON entry and completed “暂无分析数据” state with no loading or error alert. Existing component source confirms an API read failure would display an alert; this is evidence for successful Owner page access and empty-history read. No cookies, passwords or auth tokens inspected.

Verified configuration chain: new Preview build uses the four Preview-only values set from xaqzeytphjbtzbrdvqbr; anon and service-role JWT ref checked before submission, Owner UUID obtained from this Preview, Ready deployment contains Creator page/API. No Production credentials copied. Actual non-Owner web session was not created; Owner API regression tests and Preview role-denial tests previously passed, but they are not labeled a live non-Owner login test.

RPC database append/read/least-privilege tests passed in the previous approved Preview transaction. Website POST -> RPC real write has not been exercised here, deliberately avoiding synthetic saved history; it is a first-real-batch acceptance item. Normal repository append code uses RPC only; direct table INSERT remains forbidden.

First batch preparation handoff: request 30 sequential search videos (or actual smaller count), one IP/latest/ended24h fixed profile; actual dates only, unknown fields null. Character/IP/alias/candidate/dedup/snapshot/current-heat/evidence/brief validation depends on observed content and reliable timestamps/author IDs. No promise of candidate promotion, complete Top10 or growth recommendation from one batch. Velocity/Potential/3d/7d retain insufficient-history handling.

Stop before importing any Observation. No new fixture, production change, schema or feature change in this app preparation step. Remaining browser/API write checks are explicit limitations, not claimed passes.
