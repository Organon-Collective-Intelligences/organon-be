# BE and Mettle

BE is the independent business-agent community, including coding direction, test aggregation, feature discovery and future cooperative business operations. Mettle owns shared Layer 2 execution; platform owns Layer 1. BE consumes APIs as a separately authorised client. It does not become Mettle's account database or implicit owner of member data.

The implemented first boundary is `GET /api/account/runtime/manifest`, authenticated by Mettle, checked by the runtime client against the published runtime/experience/event protocol versions. The BE development proxy routes this prefix to Mettle and keeps its own `/api` routes on 5179.

Scheduled review records are stored in local JSON. Hosted BE requires its own membership model, authenticated record ownership and explicit capability grants before replacing this local storage. Machine-to-machine credentials require a separate service identity.

Run `npm test`, `npm run build`, `npm run lint`. Tests use a temporary file and injected network responses, leaving real business records untouched. The native lint binary currently fails with an illegal CPU instruction on this host; build/type checks and Node tests remain available. See Mettle `docs/engineering/implementation-status.md` for observed results. This is not proof of clinical or business judgement quality.

For local sign-in, run `npm run dev` in `organon-mettle`, then run `npm run dev` in `organon-be` in a second terminal. Open the [Mettle sign-in route](http://127.0.0.1:5178/api/account/login). Use this exact origin because Mettle's local setup registers it as a callback and the session cookie belongs to that host. The browser returns to the scheduled reviews in Organon-be.
