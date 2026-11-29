# BE and Mettle

BE is the independent business-agent community, including coding direction, test aggregation, feature discovery and future cooperative business operations. Mettle owns shared Layer 2 execution; platform owns Layer 1. BE consumes APIs as a separately authorised client. It does not become Mettle's account database or implicit owner of member data.

The implemented first boundary is `GET /api/account/runtime/manifest`, authenticated by Mettle, checked against the published runtime/experience/event protocol versions. The BE development proxy routes this prefix to Mettle and keeps its own `/api` routes on 5179. The connection panel distinguishes sign-in, incompatible protocol and unavailable service. It sends no business records and makes no external side effects.

The existing local JSON records, local browser state, sample people and illustrative test counts remain a single-machine prototype. No banking, CRM or marketing connection was activated; no background business agents run through Mettle yet. Hosted BE requires its own membership model, authenticated record ownership and explicit capability grants before replacing this local storage. Machine-to-machine service credentials are a separate future identity design, not browser-cookie forwarding or user API-key reuse.

Run `npm test`, `npm run build`, `npm run lint`. Tests use a temporary file and injected network responses, leaving real business records untouched. The native lint binary currently fails with an illegal CPU instruction on this host; build/type checks and Node tests remain available. See Mettle `docs/engineering/implementation-status.md` for observed results. This is not proof of clinical or business judgement quality.

For human checks, run Mettle on 4300 and BE on 5178/5179. Check its connection panel while signed out, then sign in through http://127.0.0.1:4171 and check again. Cookies are host-scoped: HTTPS `organon.localhost` sessions do not also sign in the BE `127.0.0.1` host. Do not copy cookies manually. Full BE HTTPS hosting and authentication of the local record service are outside this local extraction and remain deployment work.
