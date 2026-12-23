# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Keep presentation, API logic, and persistence responsibilities in their existing tiers. Implement and verify the data contracts first, then the API behavior that depends on them, and finally the frontend views through the shared API client. Do not add authentication.

- Presentation tier decision: Keep route-level UI in React and API requests in the shared frontend client. Render loading, error, empty, and successful-data states accessibly; do not call the database or hard-code API results in views.
- Logic tier decision: Implement the `/api/*` contracts in the Express routes/services. Validate request shape and references before persistence, return deliberate 4xx responses for invalid or unknown input, and keep the API on port `8000` behind the Vite `/api` proxy.
- Data tier decision: Use Mongoose models for users, teams, activities, and workouts, with required fields and references represented in the schemas. Keep seed data repeatable and non-destructive so unrelated existing records are preserved.
- Activity tracking approach: Accept `userId`, `teamId`, `type`, and `minutes`; validate ID format and that both referenced records exist; compute points using one consistent server-side rule and set `occurredAt` when creating the activity.
- Team management approach: Require a name, retain the submitted name and mascot, and represent members as user references. Reject a missing name with `400`.
- Leaderboard approach: Sum activity points per team, return teams in descending total-points order, and assign ranks starting at 1.
- Workout suggestions approach: Find the requested user by email and use their fitness goal and recent activity to choose relevant workouts. Put the best match first with a reason; return a deliberate 4xx when no user matches.

## Test plan

Run the focused contract suite for the tier being changed, then run both builds before considering the implementation complete.

| Check | Command | What a failure indicates |
| --- | --- | --- |
| Data contracts | `npm run test:data --prefix octofit-tracker/backend` | Model validation, defaults/references, or seed idempotency/preservation does not meet the data contract. |
| API contracts | `npm run test:api --prefix octofit-tracker/backend` | An endpoint has incorrect status codes, validation, persistence, ordering, or suggestion behavior. |
| Frontend contracts | `npm test --prefix octofit-tracker/frontend` | A page does not use/render API data correctly or is missing accessible loading, error, or empty states. |
| Backend build | `npm run build --prefix octofit-tracker/backend` | Backend TypeScript does not type-check. |
| Frontend build | `npm run build --prefix octofit-tracker/frontend` | Frontend TypeScript or Vite production compilation fails. |

Initial baseline before implementation: the backend contract suite had 8 failures out of 9 tests (the seed idempotency test passed), and all 15 frontend contract tests failed. Both backend and frontend builds passed. Rerun the focused suites after each tier is implemented; update this baseline with the final results.
