import {
  Account,
  Asset,
  BASE_FEE,
  Horizon,
  Keypair,
  Memo,
  Operation,
  SorobanRpc,
  StrKey,
  TransactionBuilder,
} from 'stellar-sdk';
import { getNetworkConfig } from '../config/networkConfig.js';

export const getHorizonServer = (networkId = 'testnet') => {
  const { horizonUrl } = getNetworkConfig(networkId);
  return new Horizon.Server(horizonUrl, { allowHttp: horizonUrl.startsWith('http://') });
};

export const getSorobanServer = (networkId = 'testnet') => {
  const { sorobanRpcUrl } = getNetworkConfig(networkId);
  return new SorobanRpc.Server(sorobanRpcUrl, { allowHttp: sorobanRpcUrl.startsWith('http://') });
};

/**
 * Generate a fresh Stellar Ed25519 keypair.
 */
export const createRandomKeypair = () => {
  const pair = Keypair.random();
  return {
    publicKey: pair.publicKey(),
    secretKey: pair.secret(),
  };
};

/**
 * Derive public/secret pair from an existing secret seed (`S...`).
 */
export const keypairFromSecret = (secretKey) => {
  if (!StrKey.isValidEd25519SecretSeed(secretKey)) {
    throw new Error('Invalid Stellar secret key format');
  }
  const pair = Keypair.fromSecret(secretKey);
  return {
    publicKey: pair.publicKey(),
    secretKey: pair.secret(),
  };
};

/**
 * Fund a Stellar account on Testnet, Futurenet, or Local Friendbot.
 */
export const fundWithFriendbot = async (publicKey, networkId = 'testnet') => {
  const config = getNetworkConfig(networkId);
  if (!config.friendbotUrl) {
    throw new Error(`Friendbot is not available on ${config.name}`);
  }
  const url = `${config.friendbotUrl}?addr=${encodeURIComponent(publicKey)}`;
  const response = await fetch(url);
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Friendbot funding failed (${response.status}): ${body}`);
  }
  return response.json();
};

/**
 * Fetch normalized account summary from Horizon.
 */
export const fetchAccount = async (publicKey, networkId = 'testnet') => {
  const server = getHorizonServer(networkId);
  const config = getNetworkConfig(networkId);
  const account = await server.loadAccount(publicKey);

  const balances = (account.balances || []).map((b) => ({
    assetType: b.asset_type,
    assetCode: b.asset_type === 'native' ? 'XLM' : b.asset_code || 'UNKNOWN',
    assetIssuer: b.asset_issuer || null,
    balance: b.balance,
  }));

  const nativeBalance = balances.find((b) => b.assetCode === 'XLM')?.balance || '0.0000000';

  return {
    publicKey: account.accountId(),
    sequence: account.sequenceNumber(),
    nativeBalance,
    balances,
    subentryCount: account.subentry_count || 0,
    thresholds: account.thresholds || {},
    signers: account.signers || [],
    homeDomain: account.home_domain || null,
    explorerUrl: config.explorerBaseUrl ? `${config.explorerBaseUrl}/account/${publicKey}` : null,
  };
};

/**
 * Fetch recent transactions for a Stellar public key.
 */
export const fetchAccountTransactions = async (publicKey, networkId = 'testnet', limit = 10) => {
  const server = getHorizonServer(networkId);
  const config = getNetworkConfig(networkId);
  const page = await server.transactions().forAccount(publicKey).limit(limit).order('desc').call();

  return (page.records || []).map((tx) => ({
    id: tx.id,
    hash: tx.hash,
    successful: tx.successful,
    createdAt: tx.created_at,
    sourceAccount: tx.source_account,
    feeCharged: tx.fee_charged,
    operationCount: tx.operation_count,
    memo: tx.memo || null,
    ledger: tx.ledger_attr,
    explorerUrl: config.explorerBaseUrl ? `${config.explorerBaseUrl}/tx/${tx.hash}` : null,
  }));
};

/**
 * Fetch details of a single transaction by hash from Horizon.
 */
export const fetchTransaction = async (hash, networkId = 'testnet') => {
  const server = getHorizonServer(networkId);
  const config = getNetworkConfig(networkId);
  const tx = await server.transactions().transaction(hash).call();

  return {
    id: tx.id,
    hash: tx.hash,
    successful: tx.successful,
    createdAt: tx.created_at,
    sourceAccount: tx.source_account,
    feeCharged: tx.fee_charged,
    operationCount: tx.operation_count,
    memo: tx.memo || null,
    ledger: tx.ledger_attr,
    envelopeXdr: tx.envelope_xdr,
    resultXdr: tx.result_xdr,
    explorerUrl: config.explorerBaseUrl ? `${config.explorerBaseUrl}/tx/${tx.hash}` : null,
  };
};

/**
 * Probe Horizon latest ledger and Soroban RPC health.
 */
export const fetchNetworkStatus = async (networkId = 'testnet') => {
  const horizon = getHorizonServer(networkId);
  const soroban = getSorobanServer(networkId);

  const [ledgerRes, sorobanHealth] = await Promise.allSettled([
    horizon.ledgers().limit(1).order('desc').call(),
    soroban.getHealth(),
  ]);

  const latestLedger =
    ledgerRes.status === 'fulfilled' ? ledgerRes.value?.records?.[0]?.sequence ?? null : null;

  return {
    network: networkId,
    horizonReachable: ledgerRes.status === 'fulfilled',
    latestLedger,
    sorobanReachable: sorobanHealth.status === 'fulfilled',
    sorobanStatus:
      sorobanHealth.status === 'fulfilled' ? sorobanHealth.value?.status || 'healthy' : 'unreachable',
  };
};

const toSdkOperation = (op) => {
  const amount = String(op.amount ?? '1');
  switch (op.type) {
    case 'payment':
      return Operation.payment({
        destination: op.destination,
        asset: op.assetCode && op.assetCode !== 'XLM' && op.assetIssuer
          ? new Asset(op.assetCode, op.assetIssuer)
          : Asset.native(),
        amount,
      });
    case 'createAccount':
      return Operation.createAccount({
        destination: op.destination,
        startingBalance: amount,
      });
    case 'manageData':
      return Operation.manageData({
        name: op.name,
        value: op.value || null,
      });
    case 'setOptions':
      return Operation.setOptions({
        homeDomain: op.homeDomain || undefined,
      });
    default:
      throw new Error(`Unsupported operation type: ${op.type}`);
  }
};

/**
 * Construct an unsigned XDR transaction envelope for preview or external signing.
 */
export const buildTransactionXdr = ({
  sourcePublicKey,
  sequence = '0',
  operations = [],
  memoText = '',
  feeStroops = BASE_FEE,
  networkId = 'testnet',
}) => {
  if (!StrKey.isValidEd25519PublicKey(sourcePublicKey)) {
    throw new Error('Valid Stellar public key (G...) is required');
  }
  if (!operations.length) {
    throw new Error('At least one operation is required');
  }

  const { networkPassphrase } = getNetworkConfig(networkId);
  const account = new Account(sourcePublicKey, String(sequence));
  const builder = new TransactionBuilder(account, {
    fee: String(feeStroops || BASE_FEE),
    networkPassphrase,
  });

  operations.forEach((op) => builder.addOperation(toSdkOperation(op)));
  if (memoText) {
    builder.addMemo(Memo.text(memoText.slice(0, 28)));
  }

  const transaction = builder.setTimeout(180).build();
  return {
    xdr: transaction.toXDR(),
    hash: transaction.hash().toString('hex'),
    transaction,
  };
};

/**
 * Build, sign with the source secret key, and submit a transaction to Horizon.
 */
export const submitSignedTransaction = async ({
  sourceSecret,
  operations = [],
  memoText = '',
  feeStroops = BASE_FEE,
  networkId = 'testnet',
}) => {
  const keypair = Keypair.fromSecret(sourceSecret);
  const server = getHorizonServer(networkId);
  const account = await server.loadAccount(keypair.publicKey());

  const { transaction } = buildTransactionXdr({
    sourcePublicKey: keypair.publicKey(),
    sequence: account.sequenceNumber(),
    operations,
    memoText,
    feeStroops,
    networkId,
  });

  transaction.sign(keypair);
  const result = await server.submitTransaction(transaction);
  const config = getNetworkConfig(networkId);

  return {
    hash: result.hash,
    ledger: result.ledger,
    successful: result.successful ?? true,
    envelopeXdr: result.envelope_xdr,
    explorerUrl: config.explorerBaseUrl ? `${config.explorerBaseUrl}/tx/${result.hash}` : null,
  };
};

export default {
  getHorizonServer,
  getSorobanServer,
  createRandomKeypair,
  keypairFromSecret,
  fundWithFriendbot,
  fetchAccount,
  fetchAccountTransactions,
  fetchTransaction,
  fetchNetworkStatus,
  buildTransactionXdr,
  submitSignedTransaction,
};
