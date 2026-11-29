# Human testing walkthrough

This walkthrough checks the scheduled-update RCI workflow and the shared local store. The website/CLI records are private to this machine; use appropriate care when entering real contact information.

## Start

From the repository folder, run `npm install` once, then `npm run dev`. Open <http://localhost:5178>.

## Scheduled updates in the website

1. Start with `npm run dev`, then open <http://localhost:5178> and choose **Scheduled updates**.
2. Confirm the four current streams show their schedule, latest known status, closing summary/question, and **Open source chat** link.
3. On a stream, use **Update closing summary** to save a test closing question. Refresh the page; confirm the new text remains.
4. Add an action with a title, owner and due date. Mark it complete, then reopen it.
5. Add a test contact. Prepare an email draft and confirm it appears under **Email drafts**; use **Copy**. Confirm no email was sent.
6. Suggest a meeting time and confirm it appears under **Meeting suggestions**. Confirm no calendar event was created.
7. Confirm error/upcoming states are visible for the failed ecosystem scan and the Friday structure review.

## CLI and shared-store checks

1. Run `npm run cli -- streams` and confirm the same streams/summaries shown by the website.
2. Run `npm run cli -- summary organon-land-watch "CLI shared-store check"`, then refresh the website and confirm it sees that exact summary.
3. Run `npm run cli -- action add --stream organon-land-watch --title "CLI shared action" --owner "Test owner"`; confirm it appears in the website.
4. Run `npm run cli -- actions`, then complete the test action using `npm run cli -- action done <follow-up-id>`.
5. Check `npm run cli -- help` for all supported commands.

The original Overview/pilot demo panels continue to use browser local storage and are separate from scheduled-update records. The local API is bound to loopback only. There is no Gmail/Calendar integration or automatic ChatGPT schedule import in this first iteration.
