# Core-2: GlassLink G1 Simulator

React + Vite simulator for the BLE assignment.

Most UI files are plain JSX/JS so the app is easy to edit:

- `src/App.jsx`
- `src/components/*.jsx`
- `src/store/simStore.js`

The copied protocol parser remains in TypeScript because it is shared with Core-1 and keeps the packet handling typed.

## Run

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`.
