# 🚌 Campus GPS (CGPS) – Frontend

> **Live Bus Stop Queues & Wait Times**

Welcome to the frontend of **Campus GPS (CGPS)**! This web application helps students, faculty, and campus visitors check live bus line queues, and see how long the wait should be before they head to the stop.

---

## 🌟 What is Campus GPS?

On large university campuses, catching a shuttle bus can mean waiting in crowded lines with no idea when the next bus will arrive or if it will be full. 

**Campus GPS solves this problem by providing:**
1. **Live Queue Levels**: See how busy each campus bus stop is right now.
2. **Estimated Wait Times**: Worked out from how long earlier passengers really waited.
3. **Automatic and Manual Stop**: Tap "Start queue" when you reach the stop. Your phone's GPS shows when you board and ends the wait, or tap "I've boarded" or "Leave the queue" yourself.
4. **One-Click Sign In**: Use your Google account, or look around as a guest.

---

## ✨ Features Built So Far

### 1. 🚍 Bus Stop Queues (`/home`)
- **Predicted waits**: Each stop shows its usual wait as a close range ("8–14 min"), how often real waits fell inside it, and the crowd, refreshed every minute. Without a crowd report in the last 15 minutes it shows what is usual at that hour. Guests can see it too.
- **Service hours**: Outside them the card shows the backend's "No buses available" message instead of a wait, and "You may miss the last bus" near closing time. People can still start a queue and then see the same message. The backend decides the hours.
- **Start queue**: Pick your stop and how busy it looks. The app sends your GPS position about every 5 seconds until the server sees that you boarded or left.
- **Picks up where it was**: Reloading the page brings the waiting screen back.
- **Loading screen**: Shown while the server starts. After 2 minutes (5 seconds when the backend is on localhost) you can continue without it.

> Keep the app open on screen until you board. Phones give a web app no GPS while the screen is locked. The app keeps the screen on while you queue, and when you come back it sends your position straight away, so the server can usually still work out your wait.

### 📲 Install the app
- **Android (Chrome):** a pop-up on the home page offers **Install**. Or open Chrome's menu and tap **Install app**.
- **iPhone and iPad (Safari):** tap **Share**, then **Add to Home Screen**. The pop-up shows these steps.
- The pop-up is easy to ignore: **Not now** or **×** hides it until the app is opened again, and it never shows inside the installed app.
- A banner at the top of the home page, under the menu bar, stays there with the same install button or steps.
- Built with `vite-plugin-pwa` (`vite.config.ts`). The app icons are in `public/` (`pwa-*.png`, `maskable-icon-512x512.png`, `apple-touch-icon-180x180.png`, `app-icon.svg`).

### 📴 Offline
- The installed app opens without internet.
- **No internet when you start a queue:** it starts anyway and is saved on the phone, with a GPS reading every 5 seconds. As soon as there's a connection it is sent to the server, then deleted from the phone. Tapping "I've boarded" offline saves the time of the tap and sends it too.
- **Connection lost during a queue:** readings are saved and sent when it comes back.
- Everything waiting to be sent is in IndexedDB (`cgps-offline`), so it survives closing the app. See `src/services/offlineStore.ts` and `src/services/queueTracker.ts`.

### Admin screens
- **Dashboard** (`/admin`): What is going on now, then charts of waits, crowds and prediction accuracy, filtered by day, hours and time gap. Also the PDF report.
- **Passenger logs** (`/admin/logs`): Every wait with the passenger's name and how it ended, filtered by stop. Read only.
- **Settings** (`/admin/settings`): What the predictions start from, the email report, and the bus stop positions below.
- **Bus stop positions**: Set where each stop is and its radius. Passengers can only queue at stops that have a position.

### 2. 🔐 Sign-in (`/login`)
- **Continue with Google** is the only way to sign in. The first sign-in creates the account with your Google name.
- **Change name** on the home page sets another display name. Signing in again keeps it.
- **Continue as guest** opens the home page with the predicted waits. Joining a queue needs an account.

### 3. 🎨 Design
- **Light and dark mode**: Light is the default. The button in the header switches, and the choice is remembered.
- **Colours**: White and grey with one blue. They are variables in `src/index.css`, with a light and a dark value each. Use those in components instead of fixed colours, so that both modes keep working.

---

## 🚀 How to Run the Frontend Locally

No advanced programming knowledge required! Just follow these 3 simple steps:

### Step 1: Install Node.js
If you don't already have Node.js installed, download the **LTS version** from [nodejs.org](https://nodejs.org/) (installer takes ~1 minute).

### Step 2: Open a Terminal & Install Dependencies
Open **Command Prompt**, **PowerShell**, or **Terminal**, navigate to the frontend folder, and install packages:

```bash
cd "C:\Users\User\Desktop\Projects\typescript_projects\Frontend-CGPS"
npm install
```

### Step 3: Start the Development Server
Run this command:

```bash
npm run dev
```

You will see output like:
```text
  VITE v8.x.x  ready in 300 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

Now open your web browser (Chrome, Edge, Safari, Firefox) and go to:
👉 **[http://localhost:5173](http://localhost:5173)**

---

## 🧭 Page Navigation & Routes

| URL Path | Page | Description |
|---|---|---|
| `/` or `/login` | **Sign In (Default Landing)** | Continue with Google, or as a guest. |
| `/home` | **Campus Home Dashboard** | Live bus queues, wait times and your own queue. |
| `/admin` | **Admin dashboard** | Charts and prediction accuracy. Admins only. |
| `/admin/logs` | **Passenger logs** | Queue records with names. Admins only. |
| `/admin/settings` | **Admin settings** | Predictions, email report and bus stop positions. Admins only. |
| `/auth/callback` | **Google Return** | The backend sends the user here after Google sign-in. |

---

## 📁 Project Structure (Where Everything Lives)

```text
Frontend-CGPS/
├── public/                 # Static assets (icons, images)
├── src/
│   ├── pages/              # HomePage, AuthPage, AdminQueuePage
│   ├── components/
│   │   ├── QueuePanel.tsx, StopCard.tsx, PlaceStopForm.tsx
│   │   ├── SiteHeader.tsx, ThemeToggle.tsx, MessageCard.tsx
│   │   └── ServerGate.tsx  # Loading screen
│   ├── hooks/
│   │   ├── useQueue.ts     # The user's own queue: start, resume, stop, result
│   │   ├── useForecasts.ts # Crowd level and wait per stop, every minute
│   │   ├── useServerReady.ts # Waits until the server answers
│   │   ├── useTheme.ts     # Light or dark mode
│   │   └── useWakeLock.ts  # Keeps the screen on while waiting
│   ├── services/
│   │   ├── apiClient.ts    # Fetch wrapper, session and token refresh
│   │   ├── authService.ts  # Sign-in endpoints
│   │   ├── queueService.ts # Queue, bus stop and admin endpoints
│   │   └── queueTracker.ts # Sends GPS over WebSocket while waiting
│   ├── types/              # Shapes shared with the backend
│   ├── utils/              # GPS and formatting
│   ├── styles/
│   ├── App.tsx             # Main router connecting all pages
│   ├── main.tsx            # React application startup entry
│   └── index.css           # Theme colours, buttons and form controls
├── package.json            # Project configuration and libraries (React 19, Vite, TypeScript)
├── vite.config.ts          # Local server settings
└── README.md               # This guide!
```

---

## 🔗 How It Connects to the Backend

The frontend calls the backend directly, at `VITE_API_URL` (default `http://localhost:8080`). To use another one, put this in `.env.local`:

```bash
VITE_API_URL=https://your-backend-host
```

- The WebSocket address is derived from it: `https://host` becomes `wss://host/ws`.
- The backend's `FRONTEND_URL` must match the address in the browser exactly, including `http`/`https` and the port.
- Browsers only give GPS to pages on HTTPS or `localhost`. Testing on a phone through `http://192.168...` fails.
- Signing in returns tokens, kept in `sessionStorage`: they survive a reload, and closing the tab signs the user out. Each tab signs in separately.

---

## ❓ Frequently Asked Questions (FAQ)

#### Q: Can I test the dashboard without running the backend?
Only the pages themselves: click **Continue anyway** on the loading screen. Crowd levels, wait times and queues all come from the backend and need an account.

#### Q: How do I try a queue away from a bus stop?
In Chrome, open DevTools > More tools > Sensors and enter the coordinates of a stop, as saved on the admin screen.

#### Q: How do I test the backend connection?
1. Start the backend on port `8080` (see the backend README).
2. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on the backend, then use **Continue with Google** on `/login`. Your name appears in the header.

#### Q: What if I see "Failed to fetch" or "Could not connect"?
Make sure the backend server is running on `http://localhost:8080`. Check the Backend README for instructions on running it.
