# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Connecting the backend

The UI talks to the backend only through `src/services/api.js`. It runs against a built-in mock by default, so the demo works with no server.

| Variable | Default | Meaning |
|---|---|---|
| `VITE_USE_MOCK` | `true` | `true` uses the mock API. Set to `false` to call the real backend. |
| `VITE_API_URL` | `http://localhost:8000` | Base URL of the FastAPI backend. Only used when `VITE_USE_MOCK=false`. |

Copy `.env.example` to `.env` and edit it, then restart `npm run dev`.

### Mock mode

- Mock calls wait 150 to 900 ms to feel like a network.
- "Simulate offline" (stored as `toxiguard-mock-offline` in `localStorage`) makes every call except sign-in fail with a network error, so error states can be demoed.
- Model metrics in mock mode are sample values.

### Demo accounts (mock mode)

All use the password `password`.

| Email | Role |
|---|---|
| `admin@toxiguard.demo` | Admin |
| `moderator@toxiguard.demo` | Moderator |
| `user@toxiguard.demo` | User |

Any other credentials show "Invalid credentials".

### Contract and tests

The endpoints and JSON shapes the backend must provide are in [`docs/api-contract.md`](docs/api-contract.md). Run the unit tests with `npm test`.
