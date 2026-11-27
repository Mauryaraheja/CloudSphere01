# CloudSphere frontend

A responsive React dashboard that shows the health of three cloud providers (AWS, Azure and GCP) in one place: live CPU, memory and storage, metric history, alerts, and the thresholds that trigger them.

It reads from the CloudSphere backend on AWS. AWS figures come from real measurements. Azure and GCP are simulated, and the UI says so wherever they appear.

![Dashboard](docs/screenshots/dashboard.png)

## Highlights

- **One data layer.** Every read and write goes through `src/api.js`. It signs in through Amazon Cognito and calls the API Gateway backend, so components stay independent of backend details.
- **Threshold-aware UI.** Each metric bar is coloured by its distance to *your* threshold (green below, amber within 10 points, red above), with a tick marking the limit. A provider card gets a red border as soon as any metric crosses its limit.
- **Live without leaks.** The Dashboard and Alerts pages refresh every 60 seconds with a visible countdown. Polling stops when you leave the page, and responses that arrive late are ignored.
- **Every state handled.** Each data page has loading skeletons, an error state with Retry, and an empty state. A 401 from any call signs the user out and explains why.
- **Monochrome by design.** Black and white with hairline borders, Geist and Geist Mono type, and tabular numbers. Colour appears only to signal status. Chart series are told apart by line style (solid, dashed, dotted), so the chart works without colour. Includes a dark theme.
- **Keyboard first.** Press <kbd>⌘K</kbd> / <kbd>Ctrl K</kbd> for a command menu to jump to any page or provider, switch theme or sign out. Every control has a visible focus ring, form fields have labels, and there is a skip link.
- **Settings preview.** While you edit thresholds, a live table shows how many of the current readings would raise an alert.

## Screenshots

| History | Alerts |
| --- | --- |
| ![History](docs/screenshots/history.png) | ![Alerts](docs/screenshots/alerts.png) |

| Settings | Dark theme |
| --- | --- |
| ![Settings](docs/screenshots/settings.png) | ![Dashboard, dark](docs/screenshots/dashboard-dark.png) |

<img src="docs/screenshots/mobile.png" alt="Dashboard at phone width" width="260" />

## Getting started

Requires Node 18 or newer and a deployed CloudSphere backend.

```bash
npm install
cp .env.example .env.local   # then fill in the three values
npm run dev                  # http://localhost:5173
```

Sign in with a user that exists in your Cognito user pool. The app has no sign-up page. A user who still has a temporary password must set a permanent one first.

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot reload |
| `npm run build` | Production build into `dist/` (plain static files) |
| `npm run preview` | Serve the built `dist/` folder locally |

The app uses `HashRouter` and relative asset paths, so you can host `dist/` on any static host (GitHub Pages, Netlify, S3) and page refreshes still work. The host's address must also be added to the API's allowed CORS origins.

## Configuration

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | Base URL of the API Gateway HTTP API |
| `VITE_COGNITO_CLIENT_ID` | Cognito app client ID (a client without a secret, with `USER_PASSWORD_AUTH` enabled) |
| `VITE_COGNITO_REGION` | AWS region of the user pool |

These values are built into the JavaScript sent to the browser, so never put secrets in them.

## Sign-in and sessions

- Sign-in calls Cognito `InitiateAuth` directly with `fetch`.
- Tokens are kept in `localStorage`, so a login survives a page refresh. The trade-off is that an injected script could read them.
- The ID token is sent with every API request and refreshed shortly before it expires.
- If the refresh fails or the API returns 401, the user is signed out.

## Routes

| Route | Page |
| --- | --- |
| `#/login` | Login |
| `#/` | Dashboard |
| `#/history/:provider?range=1\|6\|24` | History (`/history` redirects to AWS) |
| `#/alerts?provider=aws\|azure\|gcp` | Alerts |
| `#/settings` | Settings |
| `#/profile` | Profile |

Filters and ranges live in the URL, so a view can be bookmarked or shared.

## Project structure

```
src/
  api.js                 Only data access point: Cognito sign-in, API calls, 401 handling
  App.jsx                Routes, protected-route guard, lazy-loaded History page
  main.jsx               Entry point
  index.css              Tailwind v4 + design tokens (light and dark)
  context/
    AuthContext.jsx      Signed-in state, login/logout, reacts to 401s
    ThemeContext.jsx     Light/dark theme, saved per device
  hooks/
    useResource.js       Load + poll an api.js call; loading/error/success; stops on unmount
    useNow.js            Ticking clock for countdowns and relative times
    useThemeColors.js    Resolved CSS colours for Recharts
  lib/
    format.js            Provider/metric metadata, number and time formatting, threshold status
  components/            Layout + nav, command menu, metric bar, badges, sparkline, states
  pages/                 Login, Dashboard, History, Alerts, Settings, Profile, NotFound
docs/screenshots/        README images
```

## Stack

React 18, Vite 6, Tailwind CSS 4, React Router 6 (HashRouter), Recharts 2. No UI kit.
