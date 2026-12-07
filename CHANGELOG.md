# Changelog

## [1.0.0] — NovaOrbit Release (Forked & Extended from RudrakshSJoshi/StellarOrbit)

Personalized and extended for **CodingBabe-1** atop the original 51-commit history of [`RudrakshSJoshi/StellarOrbit`](https://github.com/RudrakshSJoshi/StellarOrbit), preserving full original commits and contributor attribution (`PRATEUSH SHARMA`, `RudrakshSJoshi`, `Mihir`, `Rudraksh Sachin Joshi`, `Mihir7b311`).

### Rebranding & Workspace Hygiene
- Rebranded application UI, HTML metadata, package manifests (`novaorbit-ide`, `novaorbit-server`), SVG logo/banner assets, and splash/header/footer components to **NovaOrbit**.
- Updated `LICENSE` and `README.md` with MIT attribution for original contributors and NovaOrbit enhancements.
- Expanded `.gitignore`, curated starter contract examples, and removed scratch/redundant files (`server2.js`, temporary scripts).

### Frontend Architecture, Utilities & UI Components
- Added centralized `networkConfig.js` and `editorConfig.js` configurations (`Testnet`, `Futurenet`, `Mainnet`, `Local`, plus Soroban snippets and language mappings).
- Implemented `utils/constants.js`, `utils/formatters.js`, `utils/validators.js`, `services/localStorage.js` (with `stellarIDE_` → `novaorbit_` key migration), and `hooks/useLocalStorage.js`.
- Implemented `services/stellarSDK.js`, `services/aiService.js`, `services/compiler.js`, `services/fileSystem.js`, `hooks/useStellar.js`, and `hooks/useCompiler.js`.
- Added reusable UI primitives (`Button`, `Modal`, `Tabs`, `Dropdown`, `Tooltip`, `EditorToolbar`, `TerminalToolbar`, `HelloWorldContract` template).
- Added global keyboard-driven `Ctrl+K` `CommandPalette`, React `ErrorBoundary`, and `ToastProvider` / `ToastContainer` replacing blocking browser `alert()` dialogs.

### Live IDE & Blockchain Integration Fixes
- Fixed `BlockchainContext` (removed browser `execAsync`, added real Ed25519 `Keypair` import and persistent TX history) and `AccountManager` (key import, clipboard copy, Friendbot funding, Futurenet selector).
- Normalized project lists across `ApiService`, `FileSystemContext`, `DeployPage`, `InteractPage`, `ProjectCodeWorkspace`, and `BackendCodePage`, and fixed `ContractList`.
- Connected `Terminal` and `CodeEditor` to real `/compile`, `/test`, `/deploy`, `/health`, and live Monaco compiler diagnostic markers.
- Implemented live Horizon/Soroban `BlockchainExplorer`, real XDR construction and Ed25519 signing in `TransactionBuilder`, `AIAssistant` drawer (`Chat`, `Security Audit`, `Test Generator`), `CopilotAssistant` presets + `Apply to Editor`, deterministic fallback ABI extraction and `--sim-only` dry-runs in `ContractInteractionPanel`, and live editor/network settings + backend file search in `Sidebar`.

### Backend Express API (`backend/server`)
- Hardened command execution (`execFile` + path traversal guard `resolveSafePath`) and modularized `lib/{validation,storage,templates,diagnostics,stellarKeys,abiParser}.js`.
- Added `/api/health`, `/api/templates`, `DELETE /api/projects/:name`, `POST /api/projects/:name/test`, structured Rust compiler diagnostics & WASM byte metrics, keypair import & Friendbot funding, dry-run `--sim-only` invocation, project-wide search (`/api/projects/:name/search`), and `/api/contracts/parse-abi`.

### Python AI Agent (`agent_backend`)
- Added lazy `GROQ_API_KEY` configuration (`config.py`) and offline fallbacks across router and specialist agents.
- Added `/health`, `/explain`, Soroban security auditor (`security_agent.py`, `/audit`), unit test generator (`test_gen_agent.py`, `/generate-tests`), deterministic Rust ABI parser fallback in `functioniser_agent.py`, rule-based `offline_advisor.py`, and hardened Copilot marker parsing.

### Testing & CI
- Added Node test suites for backend (`backend/server/tests/*.test.js`) and frontend utilities/parsers/storage (`frontend/stellar-ide/tests/*.test.js`).
- Added Python `unittest` suite (`agent_backend/tests/test_agent_backend.py`).
- Added `.github/workflows/ci.yml` validating backend tests, Python agent tests, and frontend tests + Vite production build.
