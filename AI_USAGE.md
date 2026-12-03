# AI Usage Log — CIS 3339 Data Platform (Group 16)

This file is our running record of how we used AI tools on this project. It exists mainly to satisfy the Sprint 1 appendix requirement ("what AI tools you used, what you asked them, how you verified the output, and which decisions were actually made by the team"), and to make that information easy to pull into the Sprint 3 technical report without anyone having to reconstruct it from memory later.

**Everyone adds their own entries under the task(s) they personally worked on.** Don't edit or delete someone else's entry — add yours below it. If you didn't use AI for a task, either skip that section or add a one-line "No AI used" note so it's clear it wasn't overlooked.

---

## Task ID reference

| ID | Task | Sprint | Responsible role |
| --- | --- | --- | --- |
| F1 | Migrate the frontend to the Vue Composition API | Sprint 2 | Frontend Lead |
| F2 | useApi composable + centralized API error handling | Sprint 2 | Frontend/State Lead |
| F3 | Reusable DataTable component | Sprint 2 | Frontend Lead |
| F4 | Session restore on refresh + editor-only route guards | Sprint 2 | Frontend/State Lead |
| S1 | Security: auth middleware, roles, organization isolation | Sprint 2 (frontend) & Sprint 3 (complete) | Backend/Security Lead |
| B1 | Event registration/deregistration business rules | Sprint 2 (frontend) & Sprint 3 (complete) | Backend/Data Lead |
| B2 | Centralized Express error handling + health check | Sprint 3 | Backend/Security Lead |
| D1 | Database initialization + seed data script | Sprint 3 | Backend/Data Lead |
| D2 | Deployable frontend build | Sprint 2 (frontend) & Sprint 3 (finalized) | Deployment & Docs Lead |

---

## Sprint 1 — Functional Specification & Project Plan

#### Emmanuel Bajimi

- **Tool(s) used:** Claude
- **What I asked it:** Build out the project scope and work breakdown doc — the five-role team structure, task-to-role assignments, and detailed task tables with acceptance criteria for every task, then later restructure it to nest the STUDENT-TASKS.md phase breakdown inside the existing sprint structure.
- **What it produced:** The full WBS doc, including the role descriptions, the task tables, and a mapping table tying the granular phase breakdown to the sprint deliverables with a naming scheme to avoid ID collisions.
- **How I verified it:** Checked the role assignments and task tables against the actual project requirements doc to make sure nothing was missed or misassigned.

---

## Sprint 2 — Frontend Implementation

### F1 — Composition API migration

#### Emmanuel Bajimi

- **Tool(s) used:** Claude
- **What I asked it:** Convert every Vue file from Options API to script setup, one group at a time, with no behavior changes.
- **What it produced:** Composition API versions of all 14 files, same props/validation/behavior as before.
- **How I verified it:** Reviewed each file for leftover Options API code, then confirmed the app still ran cleanly.

### F2 — useApi composable & centralized error handling

#### Emmanuel Bajimi

- **Tool(s) used:** Claude
- **What I asked it:** Build the useApi composable and one Axios interceptor to replace all the scattered try/catch error handling.
- **What it produced:** composables/useApi.js, the interceptor in api.js, and loading/error states on the list views and dashboard.
- **How I verified it:** Checked that the old try/catch blocks were gone and the app still rendered correctly.

### F3 — Reusable DataTable component

#### Andrews Baah

- **Tool(s) used:** Claude
- **What I asked it:**  Build a reusable DataTable component with sorting, pagination, and an empty state, and swap it into the client, event, and service list pages. 
- **What it produced:** components/DataTable.vue and updated findclient.vue, findevents.vue, and findservice.vue that use it.
- **How I verified it:** Ran the app and tested sorting, paging, search, and the empty state on each list page, fixing issues as they came up.

### F4 — Session restore & editor-only route guards

#### Andrews Baah 

- **Tool(s) used:** Claude
- **What I asked it:** Restore the login session on page refresh from a valid stored token and block non-editors from editor-only routes.
- **What it produced:** A restoreSession() action in loggedInUser.js called from main.js, plus requiresEditor route meta and a global navigation guard in router/index.js.
- **How I verified it:** Ran the app and checked that refreshing kept me logged in, a bad token logged me out cleanly, and a viewer was redirected from the editor URLs.

### D2 — Deployable frontend build

#### [Your Name]

- **Tool(s) used:**
- **What I asked it:**
- **What it produced:**
- **How I verified it:**

### S1 / B1 — Frontend-side behavior and mocked API contracts

#### [Your Name]

- **Tool(s) used:**
- **What I asked it:**
- **What it produced:**
- **How I verified it:**

---

## Sprint 3 — Integrated Backend, Database, Security, Deployment

### S1 — Auth middleware, roles, organization isolation

#### [Your Name]

- **Tool(s) used:**
- **What I asked it:**
- **What it produced:**
- **How I verified it:**

### B1 — Event registration business rules

#### David Vaughan

- **Tool(s) used:** Claude
- **What I asked it:**  I asked it to review the existing register and deregister endpoints in backend/routes/events.js against the B1 requirements in our scope document, and to help me rewrite them to meet those rules.
- **What it produced:** It produced a list of gaps in the original code: no organization check, a 400 error on duplicate registrations, no "Not registered" response, and no role check. It also produced rewritten endpoints.
- **How I verified it:** I reviewed the code, committed it, and tested it locally against the db:init seed data. I also tested it in Postman where a repeat registration returned "Already registered" with no duplicate, a viewer got 403, no token got 401, another organization's event got 404, and a repeat deregistration returned "Not registered." 

### B2 — Centralized error handling & health check

#### [Your Name]

- **Tool(s) used:**
- **What I asked it:**
- **What it produced:**
- **How I verified it:**

### D1 — Database initialization & seed data

#### David Vaughan

- **Tool(s) used:** Claude
- **What I asked it:** I asked it to write a script based on our existing Mongoose models that meets the D1 requirements. The script needed to create the organization matching ORG_ID, the viewer and editor demo accounts with bcrypt-hashed passwords, sample clients, services, and events with registrations, and the indexes the app needs. It also had to be safe to run more than once and stop with a clear error when settings are wrong.
- **What it produced:** It produced backend/scripts/dbInit.js, the db:init command in package.json and both .env files. It also recommended removing create_hash.js, and it seeded a second test organization so organization isolation can be checked.
- **How I verified it:** I ran npm run db:init twice and got the same record counts both times, so no duplicates were created. Then I started the backend and frontend and logged in as both user/user and admin/admin. The dashboard showed the seeded events and attendance, and the test organization's event did not appear.

### D2 — Deployment (finalized)

#### [Your Name]

- **Tool(s) used:**
- **What I asked it:**
- **What it produced:**
- **How I verified it:**

