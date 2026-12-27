# MindMirror

MindMirror is a habit-tracking website with a guest mode and an optional account mode. Guests use browser Local Storage and do not need a backend. Signed-in users use the Spring Boot services under `services/` through the API Gateway, with MySQL as the primary account data store.

## Current features

- Daily routines, custom tasks, holiday tasks, and affirmations
- Water intake tracking
- Push-up challenges and workout tools
- Feedback saved locally in the browser
- Voice control across the app using the browser's speech-recognition API

## Voice control

Every page includes a Voice control button in the lower-right corner. Use it to navigate and operate the app with commands such as:

- Navigation: `go to routine`, `open workout generator`, `show skills list`, `go back`
- Routine: `add a task called meditate`, `mark meditate complete`, `move task meditate up`, `delete affirmation I can do hard things`
- Water: `add two glasses`, `remove one glass`, `set hydration goal to ten`, `show water progress`, `delete water entry December 27`
- Workout: `log 20 push-ups`, `complete the day`, `generate a workout`, `save workout`, `clear workout history`
- Learning: `start dictation`, `answer resilience`, `add skill Java at fifty percent`, `edit skill Java to seventy percent`, `delete skill Java`
- Forms: `fill message with I feel great`, `set rating to five`, `log in`, `save profile`, `save feedback`
- Universal controls: `click view history`, `select intermediate for practice level`, `scroll to today's tasks`, `read my progress`, `help`

Voice recognition is provided by the browser, so microphone access is required and the app should be served from `localhost` or HTTPS. Chrome and Edge have the most consistent support.

## Repository layout

```text
.
├── index.html                 # GitHub Pages entry point
├── src/
│   ├── features/               # Pages and assets grouped by product feature
│   ├── shared/                 # Browser-side utilities shared by features
│   └── styles/                 # Shared page styles
└── services/                   # Spring Boot services and API gateway
```

Keep the root `index.html` and use relative links for frontend pages and assets. This lets the site work both from a local checkout and when published under a GitHub Pages project-site path.

Keep each page's HTML, CSS, and page-specific JavaScript together in its feature folder. Use descriptive kebab-case filenames, and split distinct responsibilities into small scripts such as `routine-history.js` and `affirmations.js`. Put code shared by multiple features in `src/shared/`.

## GitHub Pages

In **Settings → Pages → Build and deployment**, publish the repository root from the branch containing the site. The site has no build step. GitHub Pages serves only the static frontend; it cannot run Spring Boot applications.

## Account backend

The account flow is split into independently deployable services:

```text
services/
├── api-gateway/       # frontend entry point on :8084
├── auth-service/      # registration, login, tokens on :8081
├── user-service/      # profiles on :8082
└── data-service/      # application data on :8083
```

See [`services/README.md`](services/README.md) for startup and deployment configuration. The frontend displays the account-offline message and offers retry or guest continuation when the gateway or a domain service cannot be reached. Guest data is only removed after a successful migration and explicit confirmation.

For a complete local backend and frontend stack, run `docker compose up --build` and open `http://localhost:8080`.

## Author

Bhupesh Baghel
