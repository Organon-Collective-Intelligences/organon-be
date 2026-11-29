# AI provider boundary

## Principle

RCI is a human governance and learning process. Organon-be can be useful with no model connected. Models may help organise information, summarise evidence, identify missing context, or prepare a draft. They do not make the underlying judgement, approve a release, decide whom to contact, or send a communication.

## Provider interface

Keep provider-specific request/response handling behind a server-side adapter. The domain interface should expose a small set of named operations rather than a general-purpose agent with unrestricted tools:

- `summariseEvidence(evidence)`
- `identifyMissingContext(evidence, reviewCriteria)`
- `draftFollowUp(context, audience)`

Each response should carry the provider/model identifier, time, source record IDs, and an explicit `suggestion` status. A human must accept, edit, or dismiss it. Decisions, actions, and external side effects remain separately recorded.

## Credentials and tenant choice

- Default to no model provider.
- Let each organisation/workspace choose its provider and spending controls.
- For an OpenAI API deployment, use a company-owned API project and service account/workload identity. Keep the credential in server-side secret storage; never return it to the browser, put it in Vite `VITE_*` variables, log it, or commit it.
- Allow a self-hosted model through a server-configured compatible endpoint, with the same input controls and audit records.
- Do not make access depend on a developer's personal API key or on reading a ChatGPT browser session.

ChatGPT Plus is not a general API credential. ChatGPT and API Platform billing are separate. OpenAI also describes a distinct **Sign in with ChatGPT / use your ChatGPT plan** integration for participating apps. It does not share an API key or grant access to ChatGPT conversations, and it is only available to participating apps. Keep this as an optional future provider path if Organon-be qualifies and the organisation chooses it; do not build against private ChatGPT sessions or assume Plus automatically powers the app. See [billing separation](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform) and [using your ChatGPT plan in other apps](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites).

For API-backed OpenAI requests, use the [API key and service-account guidance](https://developers.openai.com/api/docs/guides/api-keys): a user-owned project key can support local exploration; a deployed app should have its own project service account and server-side secret lifecycle.

## Data boundary

Before sending any record to a model, show or document which fields leave the Organon-be service, which provider receives them, and what the workspace retention policy is. Support a workspace-level off switch and exclude restricted legal/IP or personal contact records by default. Save the prompt inputs/outputs only according to the organisation's retention policy.

## Delivery stages

1. Prototype and pilot workflows without a model.
2. Define provider-neutral request/response types and a server-side provider registry.
3. Add one organisation-configured provider behind a workspace setting, with usage controls and audit events.
4. Consider the official ChatGPT-plan integration only if Organon-be can participate and its limits and data sharing fit the organisation.
5. Add other API or self-hosted providers only when a pilot needs them.
