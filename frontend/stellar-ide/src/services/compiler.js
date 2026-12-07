import { API_ENDPOINTS } from '../config/networkConfig.js';

const DIAGNOSTIC_HEADER = /^(error|warning)(?:\[([^\]]+)\])?:\s+(.+)$/;
const LOCATION_LINE = /^\s*-->\s+(.+):(\d+):(\d+)\s*$/;

/**
 * Parse raw Rust / Cargo compiler output into structured diagnostic entries.
 */
export const parseRustDiagnostics = (output = '') => {
  if (!output || typeof output !== 'string') return [];
  const lines = output.split(/\r?\n/);
  const diagnostics = [];

  for (let i = 0; i < lines.length; i += 1) {
    const headerMatch = lines[i].match(DIAGNOSTIC_HEADER);
    if (!headerMatch) continue;

    const [, severity, code, message] = headerMatch;
    if (message.startsWith('could not compile') || message.startsWith('aborting due to')) {
      continue;
    }

    let file = null;
    let line = 1;
    let column = 1;

    for (let lookahead = i + 1; lookahead <= Math.min(i + 4, lines.length - 1); lookahead += 1) {
      const locMatch = lines[lookahead].match(LOCATION_LINE);
      if (locMatch) {
        file = locMatch[1].replace(/\\/g, '/');
        line = Number.parseInt(locMatch[2], 10) || 1;
        column = Number.parseInt(locMatch[3], 10) || 1;
        break;
      }
    }

    diagnostics.push({
      severity: severity === 'error' ? 'error' : 'warning',
      code: code || null,
      message: message.trim(),
      file,
      line,
      column,
    });
  }

  return diagnostics;
};

const requestJson = async (url, options = {}) => {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.error || data.details || `Request failed (${response.status})`;
    const error = new Error(message);
    error.payload = data;
    throw error;
  }
  return data;
};

/**
 * Check Express backend health and CLI toolchain availability (`cargo`, `stellar`).
 */
export const checkBackendHealth = async () => {
  try {
    return await requestJson(`${API_ENDPOINTS.backendBaseUrl}/health`);
  } catch (error) {
    return { success: false, status: 'offline', error: error.message };
  }
};

/**
 * Compile a Soroban project (`stellar contract build` / `cargo build`).
 */
export const compileProject = async (projectName) => {
  const result = await requestJson(
    `${API_ENDPOINTS.backendBaseUrl}/projects/${encodeURIComponent(projectName)}/compile`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' } }
  );

  const diagnostics =
    Array.isArray(result.diagnostics) && result.diagnostics.length > 0
      ? result.diagnostics
      : parseRustDiagnostics(result.output || result.details || '');

  return {
    ...result,
    diagnostics,
  };
};

/**
 * Run `cargo test` inside a Soroban project workspace.
 */
export const runProjectTests = async (projectName) => {
  return requestJson(
    `${API_ENDPOINTS.backendBaseUrl}/projects/${encodeURIComponent(projectName)}/test`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' } }
  );
};

/**
 * Deploy a compiled WASM contract to the selected Stellar network.
 */
export const deployProject = async ({ projectName, network = 'testnet', sourceAccount }) => {
  return requestJson(
    `${API_ENDPOINTS.backendBaseUrl}/projects/${encodeURIComponent(projectName)}/deploy`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ network, source: sourceAccount }),
    }
  );
};

export default {
  parseRustDiagnostics,
  checkBackendHealth,
  compileProject,
  runProjectTests,
  deployProject,
};
