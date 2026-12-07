import { useState, useCallback, useEffect } from 'react';
import {
  fetchAccount,
  fetchAccountTransactions,
  fetchNetworkStatus,
  fundWithFriendbot,
  submitSignedTransaction,
} from '../services/stellarSDK.js';
import { getNetworkConfig } from '../config/networkConfig.js';
import { isValidPublicKey } from '../utils/validators.js';

/**
 * Hook for querying live Stellar Horizon & Soroban RPC state and submitting transactions.
 */
export const useStellar = (networkId = 'testnet', publicKey = null) => {
  const [accountDetails, setAccountDetails] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [networkStatus, setNetworkStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const networkConfig = getNetworkConfig(networkId);

  const refreshNetworkStatus = useCallback(async () => {
    try {
      const status = await fetchNetworkStatus(networkId);
      setNetworkStatus(status);
      return status;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, [networkId]);

  const refreshAccount = useCallback(
    async (targetKey = publicKey) => {
      if (!isValidPublicKey(targetKey)) {
        setAccountDetails(null);
        setTransactions([]);
        return null;
      }
      setLoading(true);
      setError(null);
      try {
        const [details, txs] = await Promise.all([
          fetchAccount(targetKey, networkId),
          fetchAccountTransactions(targetKey, networkId, 10),
        ]);
        setAccountDetails(details);
        setTransactions(txs);
        return { details, transactions: txs };
      } catch (err) {
        setError(err.message || 'Failed to fetch Stellar account state');
        return null;
      } finally {
        setLoading(false);
      }
    },
    [networkId, publicKey]
  );

  const fundAccount = useCallback(
    async (targetKey = publicKey) => {
      if (!isValidPublicKey(targetKey)) {
        throw new Error('Valid public key is required for Friendbot funding');
      }
      setLoading(true);
      setError(null);
      try {
        const res = await fundWithFriendbot(targetKey, networkId);
        await refreshAccount(targetKey);
        return res;
      } catch (err) {
        setError(err.message || 'Friendbot funding failed');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [networkId, publicKey, refreshAccount]
  );

  const sendTransaction = useCallback(
    async ({ sourceSecret, operations, memoText, feeStroops }) => {
      setLoading(true);
      setError(null);
      try {
        const result = await submitSignedTransaction({
          sourceSecret,
          operations,
          memoText,
          feeStroops,
          networkId,
        });
        if (publicKey) {
          await refreshAccount(publicKey);
        }
        return result;
      } catch (err) {
        setError(err.message || 'Transaction submission failed');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [networkId, publicKey, refreshAccount]
  );

  useEffect(() => {
    refreshNetworkStatus();
  }, [refreshNetworkStatus]);

  useEffect(() => {
    if (isValidPublicKey(publicKey)) {
      refreshAccount(publicKey);
    } else {
      setAccountDetails(null);
      setTransactions([]);
    }
  }, [publicKey, networkId, refreshAccount]);

  return {
    networkConfig,
    accountDetails,
    transactions,
    networkStatus,
    loading,
    error,
    refreshAccount,
    refreshNetworkStatus,
    fundAccount,
    sendTransaction,
  };
};

export default useStellar;
