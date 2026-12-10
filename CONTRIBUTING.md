# Contributing to NovaOrbit

Thank you for your interest in contributing to **NovaOrbit**! Whether you are fixing a bug, improving accessibility, expanding Soroban contract tooling, adding tests, or polishing documentation, your contributions are welcome.

Check out the open [Issues](https://github.com/Orbital-Space/Nova-Orbit/issues) (especially those labeled `good first issue` or `help wanted`) to find a task to pick up.

---

## 📁 Repository Layout

NovaOrbit is a three-service workspace:

| Service / Directory | Stack | Default Port | Purpose |
| --- | --- | --- | --- |
| `frontend/stellar-ide` | React, Vite, Monaco, `stellar-sdk` | `3000` | Browser IDE, contract workbench, explorer & transaction builder |
| `backend/server` | Node.js, Express | `5001` | Workspace file API, Stellar/Cargo CLI runner, ABI fallback parser |
| `agent_backend` | Python, FastAPI, Uvicorn, Groq | `8000` | AI routing, security auditor, test generator & offline advisor |
| `.github/workflows/ci.yml` | GitHub Actions | — | Automated CI running tests and production build across all services |

---

## 🛠️ Prerequisites

- **Node.js** 18+ (CI runs on Node 20) & **npm** 9+
- **Python** 3.10+ (CI runs on Python 3.12)
- **Git**
- **Rust** (`wasm32-unknown-unknown` target) & **Stellar CLI** (`stellar`) — required for compiling, testing, and deploying live Soroban contracts, though unit tests and offline mode run without them:
  ```sh
  rustup target add wasm32-unknown-unknown
  ```

---

## 🚀 Local Development Setup

Start each service in its own terminal from the repository root:

### 1. Backend Workspace Server (`backend/server`)
```sh
cd backend/server
npm install
# Optional: copy .env.example to .env to customize PORT or NOVAORBIT_PROJECTS_DIR
npm start
```
- Runs at `http://localhost:5001`
- Health check: `GET http://localhost:5001/api/health`

### 2. AI Agent Service (`agent_backend`)
```sh
cd agent_backend
python -m venv venv
# Windows (PowerShell/CMD): venv\Scripts\activate
# macOS/Linux:             source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Optional: set GROQ_API_KEY for live LLM mode
uvicorn main:app --reload --port 8000
```
- Runs at `http://localhost:8000`
- Health check: `GET http://localhost:8000/health`
- Leaving `GROQ_API_KEY` unset runs the deterministic offline advisor, static security auditor, and test scaffolding fallback.

### 3. Frontend IDE (`frontend/stellar-ide`)
```sh
cd frontend/stellar-ide
npm install
npm run dev
```
- Runs at `http://localhost:3000`
- Optional Vite env vars: `VITE_BACKEND_URL` (defaults to `http://localhost:5001/api`) and `VITE_AGENT_URL` (defaults to `http://localhost:8000`).

---

## 🧪 Running Tests & Build Checks

Every pull request triggers `.github/workflows/ci.yml`. Run the same checks locally before pushing:

### Backend Express API
```sh
cd backend/server
npm test
```

### Python AI Agent
```sh
python -m unittest discover -s agent_backend/tests -v
```

### Frontend IDE (Tests + Production Build)
```sh
cd frontend/stellar-ide
npm test
npm run build
```

---

## 🔀 Pull Request Workflow

1. **Fork & branch** from `main` using a descriptive branch name:
   - `fix/<short-description>`
   - `feat/<short-description>`
   - `docs/<short-description>`
   - `test/<short-description>`
2. **Keep changes focused** to the issue you are working on. Avoid committing local `.env` files, `node_modules`, Python virtualenvs, or unintended changes to tracked sample state (`backend/server/accounts.json`, `backend/server/contracts.json`, `backend/projects/`).
3. **Add or update tests** whenever you fix a bug or introduce new behavior.
4. **Use Conventional Commits** where possible (e.g., `feat(editor): ...`, `fix(api): ...`, `test(agent): ...`, `docs: ...`).
5. **Reference the issue** in your PR description (e.g., `Closes #<issue-number>`) and include:
   - What changed and why
   - How you verified it (commands run / screenshots for UI changes)

---

## 💬 Getting Help

If you have questions about an issue or want to propose a larger feature, open a comment on the relevant [GitHub Issue](https://github.com/Orbital-Space/Nova-Orbit/issues) before starting implementation.

---

## 📄 License

By contributing to NovaOrbit, you agree that your contributions will be licensed under the [MIT License](LICENSE).
