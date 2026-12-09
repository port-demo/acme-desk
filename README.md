# Acme Desk

A tiny support-desk product used as the **single target repo for Port software factory demos**.
It's not a real product: bugs, a vulnerable dependency and an incident switch are **planted on purpose**, so
every factory line has real work to do. Agents open PRs here; people review in Port, the IDE or Slack.

| Folder | What | Used by lines |
|---|---|---|
| `app/` | Next.js app (inbox, ticket page), `node:test` tests | Bugs, UX Improvements, UI Bugs, Growth, Integrations, Support Tickets, Incident, CVE |
| `infra/` | Terraform modules (`s3_bucket`, `sqs_queue`, `postgres`, `redis`) and `envs/<env>/requests/` | Cloud Provisioning |
| `.github/workflows/` | `ci` (app tests and build, Terraform validate), `reset demo`, `trigger incident` | all |

## Planted demo state
| Kind | Where | What |
|---|---|---|
| Bug 1 | `app/src/lib/tickets.mjs` `openCount` | Inbox badge counts closed tickets (shows 5 open, should be 3). |
| Bug 2 | `search` | Search is case-sensitive. |
| Bug 3 | `byPriority` | Low priority listed first. |
| Bug 4 | `formatDate` | Dates show one month early. |
| UI bug 5 | `app/src/app/globals.css` `.btn-search` | Search button text is invisible. |
| CVE | `app/package.json` | `lodash@4.17.20` (CVE-2021-23337, CVE-2020-28500), used by `greeting()`. |
| Incident | `app/src/config/flags.json` | **trigger incident** turns on `new_ticket_view` → every ticket page returns 500. |

## Reset
Lines merge their fixes to `main`. **reset demo** (manual, or nightly at 03:00 Israel time) restores `app/` and
`infra/` from the `seed` tag in a normal commit, which re-plants everything above and removes Cloud request files.
To change the seeded state, edit it on `main` and move the tag: `git tag -f seed && git push -f origin seed`.

## Run locally
```bash
cd app && npm install && npm run dev   # http://localhost:3000
npm test
```

Maintained by Port Solutions Engineering. The factory lines themselves live in Port (and in port-factory-cli `demo/`).
