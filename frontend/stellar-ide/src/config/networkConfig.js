export const NETWORKS = {
  testnet: {
    id: 'testnet',
    name: 'Testnet',
    horizonUrl: 'https://horizon-testnet.stellar.org',
    sorobanRpcUrl: 'https://soroban-testnet.stellar.org',
    friendbotUrl: 'https://friendbot.stellar.org',
    networkPassphrase: 'Test SDF Network ; September 2015',
    explorerBaseUrl: 'https://stellar.expert/explorer/testnet',
  },
  futurenet: {
    id: 'futurenet',
    name: 'Futurenet',
    horizonUrl: 'https://horizon-futurenet.stellar.org',
    sorobanRpcUrl: 'https://rpc-futurenet.stellar.org',
    friendbotUrl: 'https://friendbot-futurenet.stellar.org',
    networkPassphrase: 'Test SDF Future Network ; October 2022',
    explorerBaseUrl: 'https://stellar.expert/explorer/futurenet',
  },
  mainnet: {
    id: 'mainnet',
    name: 'Mainnet',
    horizonUrl: 'https://horizon.stellar.org',
    sorobanRpcUrl: 'https://soroban-mainnet.stellar.org',
    friendbotUrl: null,
    networkPassphrase: 'Public Global Stellar Network ; September 2015',
    explorerBaseUrl: 'https://stellar.expert/explorer/public',
  },
  local: {
    id: 'local',
    name: 'Local Network',
    horizonUrl: 'http://localhost:8000',
    sorobanRpcUrl: 'http://localhost:8000/soroban/rpc',
    friendbotUrl: 'http://localhost:8000/friendbot',
    networkPassphrase: 'Standalone Network ; February 2017',
    explorerBaseUrl: null,
  },
};

export const DEFAULT_NETWORK = 'testnet';

export const API_ENDPOINTS = {
  backendBaseUrl:
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_BACKEND_URL) ||
    'http://localhost:5001/api',
  agentBaseUrl:
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_AGENT_URL) ||
    'http://localhost:8000',
};

export const getNetworkConfig = (networkId = DEFAULT_NETWORK) => {
  return NETWORKS[networkId] || NETWORKS[DEFAULT_NETWORK];
};

export default NETWORKS;
