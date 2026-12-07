const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

/**
 * Create a JSON-backed workspace storage manager for projects, accounts, and contracts.
 */
const createStorage = ({ projectsDir, accountsFile, contractsFile }) => {
  const ensureInitialized = () => {
    if (!fsSync.existsSync(projectsDir)) {
      fsSync.mkdirSync(projectsDir, { recursive: true });
    }
    if (!fsSync.existsSync(accountsFile)) {
      fsSync.mkdirSync(path.dirname(accountsFile), { recursive: true });
      fsSync.writeFileSync(accountsFile, JSON.stringify({ accounts: [] }, null, 2));
    }
    if (!fsSync.existsSync(contractsFile)) {
      fsSync.mkdirSync(path.dirname(contractsFile), { recursive: true });
      fsSync.writeFileSync(contractsFile, JSON.stringify({ contracts: [] }, null, 2));
    }
  };

  const readJsonFile = async (filePath, rootKey) => {
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed?.[rootKey]) ? parsed : { [rootKey]: [] };
    } catch {
      return { [rootKey]: [] };
    }
  };

  const writeJsonFile = async (filePath, payload) => {
    await fs.writeFile(filePath, JSON.stringify(payload, null, 2));
    return true;
  };

  return {
    projectsDir,
    accountsFile,
    contractsFile,
    ensureInitialized,
    getAccounts: () => readJsonFile(accountsFile, 'accounts'),
    saveAccounts: (data) => writeJsonFile(accountsFile, data),
    getContracts: () => readJsonFile(contractsFile, 'contracts'),
    saveContracts: (data) => writeJsonFile(contractsFile, data),
  };
};

module.exports = { createStorage };
