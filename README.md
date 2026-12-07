# NovaOrbit

![NovaOrbit Banner](data/novaorbit-banner.svg)

### **AI-Native Stellar & Soroban Smart Contract Studio**

> Personalized and extended from [`RudrakshSJoshi/StellarOrbit`](https://github.com/RudrakshSJoshi/StellarOrbit) by [**CodingBabe-1**](https://github.com/CodingBabe-1), preserving the complete original commit history and contributor attribution.

---

## ✨ What's in NovaOrbit

- **Monaco Soroban IDE**: Syntax highlighting, Soroban SDK snippets, live compiler diagnostics, command palette (`Ctrl+K`), multi-tab editing, and Dark/Light themes.
- **Real Stellar & Soroban Toolchain Integration**:
  - Project scaffolding with templates (`hello-world`, `counter`, `token`, `escrow`).
  - One-click WASM compilation & optimization (`stellar contract build` & `optimize`), `cargo test` runner, and structured Rust error diagnostics.
  - Deploy contracts directly to Testnet, Futurenet, Mainnet, or Local networks.
- **Interactive Contract Workbench**:
  - Dual-mode ABI extraction: AI-powered (`agent_backend`) plus deterministic offline Rust AST/regex fallback (`POST /api/contracts/parse-abi`).
  - Typed parameter forms, simulation mode, and invocation history.
- **Live Accounts, Transactions & Explorer**:
  - Keypair generation, secret-key import (`stellar-sdk`), Friendbot testnet funding, real XDR building/signing/submission, and Horizon/Soroban explorer queries.
- **Upgraded AI Agent Suite (`agent_backend`)**:
  - Multi-agent routing (`general`, `storage`, `cross_contract`, `atomic_swap`), inline Copilot fixes, contract security auditing (`/audit`), unit test generation (`/generate-tests`), and graceful offline heuristic fallback when `GROQ_API_KEY` is unset.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    UI["NovaOrbit Frontend (React + Vite + Monaco + stellar-sdk)"]
    API["Workspace & Stellar CLI Server (Express :5001)"]
    AI["AI Agent Service (FastAPI :8000)"]
    CHAIN["Stellar Horizon & Soroban RPC"]

    UI <-->|REST / JSON| API
    UI <-->|AI Chat / Audit / ABI| AI
    UI <-->|Accounts / TX / Explorer| CHAIN
    API -->|stellar / cargo CLI| CHAIN
```

---

## 🛠️ Setup & Development

### Prerequisites
- **Node.js** 18+ & **npm** 9+
- **Python** 3.10+
- **Rust** (`wasm32-unknown-unknown` target) & **Stellar CLI** (`stellar`)

### 1. Frontend (`frontend/stellar-ide`)
```sh
cd frontend/stellar-ide
npm install
npm run dev
```
Runs at `http://localhost:3000`.

### 2. Backend Workspace Server (`backend/server`)
```sh
cd backend/server
npm install
npm start
```
Runs at `http://localhost:5001`. Health check: `GET http://localhost:5001/api/health`.

### 3. AI Agent Backend (`agent_backend`)
```sh
cd agent_backend
python -m venv venv
# Windows: venv\Scripts\activate | macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Optional: set GROQ_API_KEY for LLM mode
uvicorn main:app --reload --port 8000
```
Runs at `http://localhost:8000`. Health check: `GET http://localhost:8000/health`.

---

## 👥 Attribution & Credits

NovaOrbit is built on top of **StellarOrbit** (Aleph Hackathon 2024 Stellar Track Winner & Top Overall Project). All original git commits and contributors are retained intact:

- **Maintainer & NovaOrbit Personalization**: [CodingBabe-1](https://github.com/CodingBabe-1)
- **Original StellarOrbit Creators & Contributors**:
  - [RudrakshSJoshi](https://github.com/RudrakshSJoshi)
  - [Prateush Sharma](https://github.com/prateushsharma)
  - [Mihir](https://github.com/Mihir7b311)

---

## 📄 License

Licensed under the [MIT License](LICENSE).
