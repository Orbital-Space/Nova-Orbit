export const APP_NAME = 'NovaOrbit';
export const APP_VERSION = '1.0.0';
export const STORAGE_PREFIX = 'novaOrbit_';
export const LEGACY_STORAGE_PREFIX = 'stellarIDE_';

export const PROJECT_TEMPLATES = [
  {
    id: 'hello-world',
    name: 'Hello World',
    description: 'Minimal Soroban greeting contract with unit tests',
  },
  {
    id: 'counter',
    name: 'Persistent Counter',
    description: 'Instance-storage counter with TTL extension and tests',
  },
  {
    id: 'token',
    name: 'Token Vault',
    description: 'Simple token balance & transfer contract using Soroban storage',
  },
  {
    id: 'escrow',
    name: 'Escrow Contract',
    description: 'Two-party conditional escrow with authorization checks',
  },
];

export const STELLAR_STROOPS_PER_XLM = 10_000_000;
export const DEFAULT_BASE_FEE_XLM = '0.00001';
export const DEFAULT_BASE_FEE_STROOPS = '100';
