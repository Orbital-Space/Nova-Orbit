import { API_ENDPOINTS } from '../config/networkConfig.js';
import { unescapeAgentText } from '../utils/formatters.js';

const postJson = async (url, payload, signal) => {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Request failed (${response.status}): ${detail || response.statusText}`);
  }
  return response.json();
};

/**
 * Check availability and configured mode of the AI agent service.
 */
export const checkAgentHealth = async (signal) => {
  try {
    const response = await fetch(`${API_ENDPOINTS.agentBaseUrl}/health`, { signal });
    if (!response.ok) return { available: false, status: response.status };
    const data = await response.json();
    return { available: true, ...data };
  } catch (error) {
    return { available: false, error: error.message };
  }
};

/**
 * Send a general Soroban coding, debugging, or optimization prompt to `/ai`.
 */
export const askAgent = async ({ query, code = '', mode = 'assistance', signal }) => {
  const data = await postJson(
    `${API_ENDPOINTS.agentBaseUrl}/ai`,
    {
      request_type: mode,
      user_code: code,
      context: query,
    },
    signal
  );

  const rawText = data.agent_response ?? data.reply ?? data.result ?? '';
  return {
    ...data,
    reply: unescapeAgentText(rawText),
    explanation: unescapeAgentText(data.explanation ?? ''),
    optimization: unescapeAgentText(data.optimization ?? ''),
    code: data.code ? unescapeAgentText(data.code) : '',
  };
};

/**
 * Request an explanation for selected Rust/Soroban code.
 */
export const explainCode = async ({ code, query = 'Explain this Soroban code', signal }) => {
  try {
    const data = await postJson(
      `${API_ENDPOINTS.agentBaseUrl}/explain`,
      { code, query },
      signal
    );
    return {
      ...data,
      explanation: unescapeAgentText(data.explanation ?? data.reply ?? ''),
    };
  } catch {
    return askAgent({ query, code, mode: 'explanation', signal });
  }
};

/**
 * Run security and best-practice audit against Soroban contract code.
 */
export const auditContract = async ({ code, signal }) => {
  const data = await postJson(`${API_ENDPOINTS.agentBaseUrl}/audit`, { code }, signal);
  return {
    ...data,
    findings: Array.isArray(data.findings) ? data.findings : [],
    summary: unescapeAgentText(data.summary ?? ''),
  };
};

/**
 * Generate Soroban Rust unit tests (`#[cfg(test)]`) for the active contract.
 */
export const generateTests = async ({ code, signal }) => {
  const data = await postJson(`${API_ENDPOINTS.agentBaseUrl}/generate-tests`, { code }, signal);
  return {
    ...data,
    tests: unescapeAgentText(data.tests ?? data.code ?? ''),
  };
};

/**
 * Extract Soroban contract ABI functions via agent `/functioniser`,
 * falling back to deterministic backend parser when the agent is unreachable.
 */
export const parseAbi = async ({ code, signal }) => {
  try {
    const data = await postJson(`${API_ENDPOINTS.agentBaseUrl}/functioniser`, { code }, signal);
    const functions = data?.functions?.functions || data?.functions || [];
    return { functions: Array.isArray(functions) ? functions : [], source: data.source || 'agent' };
  } catch {
    const fallback = await postJson(
      `${API_ENDPOINTS.backendBaseUrl}/contracts/parse-abi`,
      { code },
      signal
    );
    const functions = fallback?.functions?.functions || fallback?.functions || [];
    return { functions: Array.isArray(functions) ? functions : [], source: 'backend-parser' };
  }
};

export default {
  checkAgentHealth,
  askAgent,
  explainCode,
  auditContract,
  generateTests,
  parseAbi,
};
