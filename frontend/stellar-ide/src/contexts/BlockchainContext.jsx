import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { API_ENDPOINTS, DEFAULT_NETWORK, getNetworkConfig } from '../config/networkConfig.js';
import { getItem, getJson, setItem, setJson } from '../services/localStorage.js';
import {
  keypairFromSecret,
  fundWithFriendbot,
  fetchNetworkStatus,
} from '../services/stellarSDK.js';
import { deployProject } from '../services/compiler.js';

const BlockchainContext = createContext(null);
const API_URL = API_ENDPOINTS.backendBaseUrl;

export const BlockchainProvider = ({ children }) => {
  const [network, setNetwork] = useState(() => getItem('network', DEFAULT_NETWORK));
  const [connected, setConnected] = useState(false);
  const [networkStatus, setNetworkStatus] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [activeAccount, setActiveAccount] = useState(() => getItem('activeAccount', null));
  const [contractInstances, setContractInstances] = useState(() => getJson('contracts', []));
  const [transactionHistory, setTransactionHistory] = useState(() => getJson('txHistory', []));
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setItem('network', network);
  }, [network]);

  useEffect(() => {
    if (activeAccount) {
      setItem('activeAccount', activeAccount);
    }
  }, [activeAccount]);

  useEffect(() => {
    setJson('contracts', contractInstances);
  }, [contractInstances]);

  useEffect(() => {
    setJson('txHistory', transactionHistory.slice(0, 50));
  }, [transactionHistory]);

  const recordTransaction = useCallback((entry) => {
    setTransactionHistory((prev) => [
      {
        id: entry.hash || `tx-${Date.now()}`,
        timestamp: new Date().toISOString(),
        ...entry,
      },
      ...prev.slice(0, 49),
    ]);
  }, []);

  const fetchAccounts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URL}/accounts`);
      const data = await response.json();
      if (data.success) {
        const list = data.accounts || [];
        setAccounts(list);
        if (list.length > 0 && (!activeAccount || !list.some((a) => a.publicKey === activeAccount))) {
          setActiveAccount(list[0].publicKey);
        }
      } else {
        setError(data.error || 'Failed to load accounts');
      }
    } catch (err) {
      setError(err.message || 'Failed to load accounts');
    } finally {
      setIsLoading(false);
    }
  }, [activeAccount]);

  const fetchContractInstances = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/contracts`);
      if (response.ok) {
        const data = await response.json();
        if (data.success && Array.isArray(data.contracts)) {
          setContractInstances(data.contracts);
          return data.contracts;
        }
      }
      return getJson('contracts', []);
    } catch {
      return getJson('contracts', []);
    }
  }, []);

  useEffect(() => {
    fetchAccounts();
    fetchContractInstances();
  }, []);

  const connectToNetwork = useCallback(
    async (targetNetwork = network) => {
      try {
        const status = await fetchNetworkStatus(targetNetwork);
        setNetworkStatus(status);
        const reachable = status.horizonReachable || status.sorobanReachable;
        setConnected(reachable);
        return reachable;
      } catch (err) {
        setConnected(false);
        setError(err.message || `Failed to connect to ${targetNetwork}`);
        return false;
      }
    },
    [network]
  );

  const disconnectFromNetwork = useCallback(() => {
    setConnected(false);
    setNetworkStatus(null);
  }, []);

  const changeNetwork = useCallback(
    async (newNetwork) => {
      if (newNetwork === network) return true;
      setNetwork(newNetwork);
      if (connected) {
        return connectToNetwork(newNetwork);
      }
      return true;
    },
    [network, connected, connectToNetwork]
  );

  const createAccount = async (accountName) => {
    setIsLoading(true);
    setError(null);
    try {
      const config = getNetworkConfig(network);
      const response = await fetch(`${API_URL}/accounts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: accountName,
          network,
          fund: Boolean(config.friendbotUrl),
        }),
      });
      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || 'Failed to create account');
      }
      await fetchAccounts();
      if (data.account?.publicKey) {
        setActiveAccount(data.account.publicKey);
      }
      return data.account;
    } catch (err) {
      setError(err.message || 'Failed to create account');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const importAccount = async (accountName, secretKey) => {
    setIsLoading(true);
    setError(null);
    try {
      const pair = keypairFromSecret(secretKey.trim());
      if (accounts.some((acc) => acc.publicKey === pair.publicKey)) {
        throw new Error('Account already imported');
      }

      const response = await fetch(`${API_URL}/accounts/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: accountName,
          publicKey: pair.publicKey,
          secretKey: pair.secretKey,
          network,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to import account');
      }

      const importedAccount = { ...data.account, privateKey: pair.secretKey };
      setAccounts((prev) => [...prev, importedAccount]);
      if (!activeAccount) {
        setActiveAccount(importedAccount.publicKey);
      }
      return importedAccount;
    } catch (err) {
      setError(err.message || 'Error importing account');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const removeAccount = async (accountName) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URL}/accounts/${encodeURIComponent(accountName)}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (!data.success) {
        setError(data.error || 'Failed to delete account');
        return false;
      }

      const removed = accounts.find((acc) => acc.name === accountName);
      const remaining = accounts.filter((acc) => acc.name !== accountName);
      setAccounts(remaining);

      if (removed && activeAccount === removed.publicKey) {
        setActiveAccount(remaining[0]?.publicKey || null);
      }
      return true;
    } catch (err) {
      setError(err.message || 'Failed to delete account');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const getAccountDetails = async (accountName) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URL}/accounts/${encodeURIComponent(accountName)}`);
      const data = await response.json();
      if (!data.success) {
        setError(data.error || 'Failed to get account details');
        return null;
      }
      setAccounts((prev) => prev.map((acc) => (acc.name === accountName ? { ...acc, ...data.account } : acc)));
      return data.account;
    } catch (err) {
      setError(err.message || 'Failed to get account details');
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  const fundAccountWithFriendbot = async (accountName) => {
    const config = getNetworkConfig(network);
    if (!config.friendbotUrl) {
      throw new Error(`Friendbot is not available on ${config.name}`);
    }

    setIsLoading(true);
    setError(null);
    try {
      const account = accounts.find((acc) => acc.name === accountName || acc.publicKey === accountName);
      if (!account) {
        throw new Error('Account not found');
      }

      const res = await fetch(`${API_URL}/accounts/${encodeURIComponent(account.name)}/fund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ network }),
      });

      if (!res.ok) {
        await fundWithFriendbot(account.publicKey, network);
      }

      await getAccountDetails(account.name);
      recordTransaction({
        type: 'friendbot-fund',
        network,
        account: account.publicKey,
        status: 'success',
        details: `Funded ${account.name} via Friendbot`,
      });
      return true;
    } catch (err) {
      setError(err.message || 'Failed to fund account');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const deployContract = async (projectName, sourceOverride) => {
    const accountObj = accounts.find((acc) => acc.publicKey === activeAccount || acc.name === activeAccount);
    const sourceAccount = sourceOverride || accountObj?.name || activeAccount;
    if (!sourceAccount) {
      throw new Error('No active account selected for deployment');
    }

    const result = await deployProject({
      projectName,
      network,
      sourceAccount,
    });
    await fetchContractInstances();
    recordTransaction({
      type: 'deploy',
      network,
      account: sourceAccount,
      contractId: result.contractId,
      status: 'success',
      details: `Deployed ${projectName}`,
    });
    return result;
  };

  const callContract = async (contractId, method, args = {}, options = {}) => {
    const accountObj = accounts.find((acc) => acc.publicKey === activeAccount || acc.name === activeAccount);
    const source = options.source || accountObj?.name || activeAccount;
    if (!source) {
      throw new Error('No active account selected for invocation');
    }

    const response = await fetch(`${API_URL}/contracts/invoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contractId,
        function: method,
        args,
        source,
        network: options.network || network,
        simulateOnly: Boolean(options.simulateOnly),
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.error || 'Failed to invoke contract');
    }

    recordTransaction({
      type: options.simulateOnly ? 'simulate' : 'invoke',
      network: options.network || network,
      account: source,
      contractId,
      method,
      status: 'success',
      details: `${method} -> ${typeof data.result === 'string' ? data.result : JSON.stringify(data.result)}`,
    });
    return data;
  };

  const contextValue = {
    network,
    connected,
    networkStatus,
    accounts,
    activeAccount,
    contractInstances,
    transactionHistory,
    isLoading,
    error,
    setActiveAccount,
    connectToNetwork,
    disconnectFromNetwork,
    changeNetwork,
    createAccount,
    importAccount,
    removeAccount,
    getAccountDetails,
    fundAccountWithFriendbot,
    deployContract,
    callContract,
    fetchAccounts,
    fetchContractInstances,
    recordTransaction,
  };

  return <BlockchainContext.Provider value={contextValue}>{children}</BlockchainContext.Provider>;
};

export const useBlockchain = () => {
  const context = useContext(BlockchainContext);
  if (!context) {
    throw new Error('useBlockchain must be used within a BlockchainProvider');
  }
  return context;
};
