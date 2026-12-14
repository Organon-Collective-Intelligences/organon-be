# Organon-be

Organon-be is the local website and CLI for the first Recursive Community Improvement (RCI) workflow: take a scheduled update, capture its closing statement or question, turn it into human-owned follow-through, and review what happened.

## Install and start the website

Install [Node.js](https://nodejs.org/) and npm, then run these commands from this folder:

```sh
npm install
npm run dev
```

Open <http://localhost:5178>. The command starts the Vue website and its local API together. Keep the terminal open while using the website; press **Ctrl+C** to stop both. If port 5178 is already in use, stop the other Organon-be dev process before starting another one.

## Scheduled-update workflow

The website opens on **All scheduled reviews**. **Code** includes its own scheduled reviews and repository tools. **News** filters the scheduled chats. Each review includes its source chat, closing summary, and follow-ups.

**Learning** reads the signed-in Mettle runtime inventory and token usage. It shows the companion template, Judgement Soul capabilities, configured provider routes, personal app and provider breakdowns, and managed workspace allowances. The roster reads Mettle registration, managed workspace roles and sponsorship, network memberships, and the signed-in person's active assessor relationships. Member usage covers runs charged to the selected workspace in the last 30 days. Run `pnpm learning:status` in Mettle to check local provider configuration without displaying credentials or sending a model request.

Each tab has an **Action dashboard**. Choose an action type and status to focus the list. After sending a draft from your mail app, use **Mark sent** to record it here. For app handoffs and agent requests, use **Update status** to record progress and a note.

For an inventory of local Git checkouts, run `npm run cli -- repos`. It looks in the parent of this checkout by default. Set `ORGANON_BE_CODE_ROOT` to use another absolute folder.

**Code → Repositories and tests** shows local HTTP status, Git branches and changes, editable feature summaries, and the last result for each configured test suite. Set `ORGANON_BE_LIVE_URL` to the production HTTPS page or health endpoint and restart Organon-be to enable the live check.

Run checks individually, by repository, or with **Run all tests**. The full queue builds and tests Soul first, then checks Mettle readiness before testing Mettle and Platform. It reuses a healthy Mettle or starts it locally for the queue. Platform’s Playwright runner starts missing app servers. Mettle database integration and Platform account browser tests are separate. Standalone Care Studio and SCC browser checks use ports 4276 and 4277 so Platform can stay up. The request box accepts phrases such as `run tests for Mettle` and `run all tests`.

For each new scheduled run:

1. Open its source chat and review the scheduled update.
2. Copy the final statement or question into **Update closing summary** and save it.
3. Paste the chat's numbered next actions into **Numbered next actions**. Review each suggested task with **Agree** or **Remove**, or use **Add action** for your own follow-up.
4. Add or verify a contact, prepare an Organon-be email draft, or save a suggested time to talk.

ChatGPT scheduled tasks do not currently sync into this local app automatically. The scheduled chat remains the source; its closing summary is imported manually. Email drafts are stored in Organon-be and are not sent. Meeting suggestions do not create Google Calendar events.

## CLI

Get the full command list with:

```sh
npm run cli -- help
```

Examples:

```sh
npm run cli -- streams
npm run cli -- show scottish-care-longevity-watch
npm run cli -- summary scottish-care-longevity-watch "Prepare the Moray concept before the consultation opens."
npm run cli -- action add --stream scottish-care-longevity-watch --title "Verify BCG contact details" --kind contact --due 2026-12-04
npm run cli -- contact add --stream scottish-care-longevity-watch --name "Example Person" --organisation "Example organisation"
npm run cli -- email-draft --stream scottish-care-longevity-watch --to person@example.org --subject "Follow-up" --body "Draft text"
npm run cli -- meeting-suggest --stream scottish-care-longevity-watch --title "Discuss the pilot" --time "2026-12-04T10:00" --attendees "Alex, Example Person"
npm run cli -- actions
npm run cli -- action done <follow-up-id>
```

Website and CLI scheduled streams, contacts, follow-ups, drafts, and meeting proposals share one local JSON store: `~/.local/state/organon-be/records.json`, or `$XDG_STATE_HOME/organon-be/records.json` when `XDG_STATE_HOME` is set. Set `ORGANON_BE_STATE_FILE` to use a specific file.

## Current boundary

This is a local single-user pilot, not a hosted multi-user workspace. There is no authentication, Gmail/Google Calendar connection, automated ChatGPT task import, or LLM integration yet. The first RCI loop is human-led: updates and proposed actions are recorded, but people make decisions and carry out external actions.

## Model provider direction

The review and action flows work without an LLM. AI should be an optional provider behind a server-side interface, used for bounded tasks such as summarising evidence or preparing a draft. A model suggestion must remain distinguishable from evidence and a human decision; it must not send messages or approve releases on its own.

Organon-be should support a workspace-selected provider: no model, an organisation's OpenAI API project, another API provider, or a self-hosted compatible endpoint. Keys belong on the server in a secret manager, never in browser code or the repository. Production workloads should use an organisation-owned service identity rather than a developer's personal key. See [AI provider architecture](docs/ai-provider-architecture.md).

ChatGPT Plus and OpenAI API access are separate products and billing systems. A Plus account is not a general-purpose API credential for a custom app. OpenAI does describe a separate **Sign in with ChatGPT / use your ChatGPT plan** integration for participating apps; that availability is limited to participating apps, so it is not something this prototype can assume. If an organisation later chooses the OpenAI API, it should create and govern its own API project and workload credential. See [ChatGPT and API billing](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform), [using your ChatGPT plan in other apps](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites), and [API keys and service accounts](https://developers.openai.com/api/docs/guides/api-keys).

## Human testing

Follow [the acceptance walkthrough](test/human-testing.md) after starting the app.

## Build

```sh
npm run build
```


## Mettle boundary

To use Mettle from Organon-be, start `npm run dev` in the sibling `organon-mettle` checkout, then start Organon-be and open the [Mettle sign-in route](http://127.0.0.1:5178/api/account/login).

BE remains the independent business-agent community. A read-only authenticated runtime connection check is now available; local records stay local. See [boundary and testing](docs/mettle-boundary.md). Run `npm test` for isolated store and runtime-client checks.

### Fictional companion preview

With `VITE_SOUL_EMERGENCE_PREVIEW=1`, the authenticated **Learning** page offers a shared Soul conversation for exploring care and living well. It uses Vue's shared preview component from the sibling platform checkout and the existing same-origin Mettle proxy. Install the sibling platform workspace before building organon-be. See the [preview configuration](../organon-platform/README.md) for Mettle flags and the cross-companion browser test.
