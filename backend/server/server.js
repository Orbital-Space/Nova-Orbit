const express = require('express');
const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const cors = require('cors');

const { createStorage } = require('./lib/storage');
const { listTemplates, getTemplateFiles } = require('./lib/templates');
const { parseRustDiagnostics, parseCargoTestOutput } = require('./lib/diagnostics');
const { parseSorobanAbi } = require('./lib/abiParser');
const {
  derivePublicKeyFromSecret,
  fetchHorizonBalance,
  fundAccountViaFriendbot,
} = require('./lib/stellarKeys');
const {
  isValidProjectName,
  isValidAccountName,
  isValidNetwork,
  isValidPublicKey,
  isValidSecretKey,
  resolveSafePath,
  runCliCommand,
} = require('./lib/validation');

const DEFAULT_ROOT_DIR = path.join(__dirname, '..');

const getProjectDir = (projectsDir, name) => {
  if (!isValidProjectName(name)) {
    throw new Error('Invalid project name');
  }
  return resolveSafePath(projectsDir, name);
};

const handlePathError = (res, error) => {
  if (error.message.includes('Access denied')) {
    return res.status(403).json({ success: false, error: error.message });
  }
  if (error.message.includes('Invalid')) {
    return res.status(400).json({ success: false, error: error.message });
  }
  return res.status(500).json({ success: false, error: error.message });
};

/**
 * Create a configured NovaOrbit Express application instance.
 */
const createApp = (options = {}) => {
  const projectsDir = options.projectsDir || path.join(DEFAULT_ROOT_DIR, 'projects');
  const accountsFile = options.accountsFile || path.join(__dirname, 'accounts.json');
  const contractsFile = options.contractsFile || path.join(__dirname, 'contracts.json');
  const cliRunner = options.cliRunner || runCliCommand;
  const fetchImpl = options.fetchImpl || globalThis.fetch;

  const store = createStorage({ projectsDir, accountsFile, contractsFile });
  store.ensureInitialized();

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/test', (_req, res) => {
    res.json({ success: true, message: 'API is working', service: 'novaorbit-server' });
  });

  app.get('/api/health', async (_req, res) => {
    const checkTool = async (bin, args) => {
      try {
        const { stdout } = await cliRunner(bin, args, { timeout: 5_000 });
        return { installed: true, version: stdout.trim().split(/\r?\n/)[0] };
      } catch {
        return { installed: false, version: null };
      }
    };

    try {
      const [cargo, stellar, projectEntries, accountsData, contractsData] = await Promise.all([
        checkTool('cargo', ['--version']),
        checkTool('stellar', ['--version']),
        fs.readdir(projectsDir, { withFileTypes: true }).catch(() => []),
        store.getAccounts(),
        store.getContracts(),
      ]);

      const projectCount = projectEntries.filter((e) => e.isDirectory()).length;
      res.json({
        success: true,
        status: 'ok',
        service: 'novaorbit-server',
        toolchains: { cargo, stellar },
        counts: {
          projects: projectCount,
          accounts: accountsData.accounts.length,
          contracts: contractsData.contracts.length,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      res.status(500).json({ success: false, status: 'error', error: error.message });
    }
  });

  // Accounts CRUD
  app.get('/api/accounts', async (_req, res) => {
    try {
      const data = await store.getAccounts();
      res.json({ success: true, accounts: data.accounts });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post('/api/accounts', async (req, res) => {
    try {
      const { name, network = 'testnet', fund = true } = req.body;
      if (!isValidAccountName(name)) {
        return res.status(400).json({ success: false, error: 'Valid account name is required' });
      }
      if (!isValidNetwork(network)) {
        return res.status(400).json({ success: false, error: 'Unsupported Stellar network' });
      }

      const accountsData = await store.getAccounts();
      if (accountsData.accounts.some((a) => a.name === name)) {
        return res.status(400).json({ success: false, error: 'Account with this name already exists' });
      }

      try {
        const genArgs = ['keys', 'generate', '--global', name, '--network', network];
        if (fund) genArgs.push('--fund');
        const { stdout: genOutput } = await cliRunner('stellar', genArgs);
        const { stdout: addressOutput } = await cliRunner('stellar', ['keys', 'address', name]);

        const newAccount = {
          name,
          publicKey: addressOutput.trim(),
          network,
          createdAt: new Date().toISOString(),
          isFunded: Boolean(fund),
        };
        accountsData.accounts.push(newAccount);
        await store.saveAccounts(accountsData);

        return res.json({
          success: true,
          account: newAccount,
          message: 'Account created successfully',
          output: genOutput,
        });
      } catch (cmdError) {
        const publicKey =
          'G' +
          Array(55)
            .fill(0)
            .map(() => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[Math.floor(Math.random() * 32)])
            .join('');

        const newAccount = {
          name,
          publicKey,
          network,
          createdAt: new Date().toISOString(),
          isFunded: Boolean(fund),
          isMock: true,
        };
        accountsData.accounts.push(newAccount);
        await store.saveAccounts(accountsData);

        return res.json({
          success: true,
          account: newAccount,
          message: 'Fallback account created (stellar CLI unavailable)',
          error: cmdError.message,
        });
      }
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post('/api/accounts/import', async (req, res) => {
    try {
      const { name, secretKey, publicKey: providedPublicKey, network = 'testnet' } = req.body;
      if (!isValidAccountName(name)) {
        return res.status(400).json({ success: false, error: 'Valid account name is required' });
      }
      if (!isValidNetwork(network)) {
        return res.status(400).json({ success: false, error: 'Unsupported Stellar network' });
      }

      let resolvedPublicKey = providedPublicKey;
      if (secretKey) {
        if (!isValidSecretKey(secretKey)) {
          return res.status(400).json({ success: false, error: 'Invalid Stellar secret key' });
        }
        resolvedPublicKey = derivePublicKeyFromSecret(secretKey);
      } else if (!isValidPublicKey(resolvedPublicKey)) {
        return res.status(400).json({
          success: false,
          error: 'Either a valid Stellar secretKey (S...) or publicKey (G...) is required',
        });
      }

      const accountsData = await store.getAccounts();
      if (
        accountsData.accounts.some(
          (a) => a.name === name || a.publicKey === resolvedPublicKey
        )
      ) {
        return res.status(409).json({
          success: false,
          error: 'An account with this name or public key already exists',
        });
      }

      const newAccount = {
        name,
        publicKey: resolvedPublicKey,
        network,
        createdAt: new Date().toISOString(),
        isImported: true,
      };
      accountsData.accounts.push(newAccount);
      await store.saveAccounts(accountsData);

      res.json({ success: true, account: newAccount, message: 'Account imported successfully' });
    } catch (error) {
      res.status(400).json({ success: false, error: error.message });
    }
  });

  app.post('/api/accounts/:name/fund', async (req, res) => {
    try {
      const { name } = req.params;
      if (!isValidAccountName(name)) {
        return res.status(400).json({ success: false, error: 'Invalid account name' });
      }
      const accountsData = await store.getAccounts();
      const account = accountsData.accounts.find((a) => a.name === name || a.publicKey === name);
      if (!account) {
        return res.status(404).json({ success: false, error: 'Account not found' });
      }

      const network = req.body?.network || account.network || 'testnet';
      try {
        const friendbotRes = await fundAccountViaFriendbot(account.publicKey, network, fetchImpl);
        account.isFunded = true;
        await store.saveAccounts(accountsData);
        return res.json({
          success: true,
          message: `Account ${account.name} funded via Friendbot`,
          account,
          friendbot: friendbotRes,
        });
      } catch (httpErr) {
        const { stdout } = await cliRunner('stellar', ['keys', 'fund', account.name, '--network', network]);
        account.isFunded = true;
        await store.saveAccounts(accountsData);
        return res.json({
          success: true,
          message: `Account ${account.name} funded via Stellar CLI`,
          account,
          output: stdout,
          fallbackReason: httpErr.message,
        });
      }
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get('/api/accounts/:name', async (req, res) => {
    try {
      const { name } = req.params;
      if (!isValidAccountName(name)) {
        return res.status(400).json({ success: false, error: 'Invalid account name' });
      }
      const accountsData = await store.getAccounts();
      const account = accountsData.accounts.find((a) => a.name === name);
      if (!account) {
        return res.status(404).json({ success: false, error: 'Account not found' });
      }

      try {
        const horizonBalance = await fetchHorizonBalance(
          account.publicKey,
          account.network || 'testnet',
          fetchImpl
        );
        if (horizonBalance !== null) {
          account.balance = horizonBalance;
        }
      } catch {
        // Horizon balance lookup is optional
      }

      res.json({ success: true, account });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.delete('/api/accounts/:name', async (req, res) => {
    try {
      const { name } = req.params;
      if (!isValidAccountName(name)) {
        return res.status(400).json({ success: false, error: 'Invalid account name' });
      }
      const accountsData = await store.getAccounts();
      const index = accountsData.accounts.findIndex((a) => a.name === name);
      if (index === -1) {
        return res.status(404).json({ success: false, error: 'Account not found' });
      }
      accountsData.accounts.splice(index, 1);
      await store.saveAccounts(accountsData);
      res.json({ success: true, message: 'Account deleted successfully' });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Contracts registry
  app.get('/api/contracts', async (_req, res) => {
    try {
      const data = await store.getContracts();
      res.json({ success: true, contracts: data.contracts });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get('/api/contracts/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const data = await store.getContracts();
      const contract = data.contracts.find((c) => c.contractId === id);
      if (!contract) {
        return res.status(404).json({ success: false, error: 'Contract not found' });
      }
      res.json({ success: true, contract });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post('/api/contracts', async (req, res) => {
    try {
      const { name, contractId, project, ownerKey, network, abi } = req.body;
      if (!name || !contractId || !project || !ownerKey || !network) {
        return res.status(400).json({ success: false, error: 'Missing required fields' });
      }
      const contractsData = await store.getContracts();
      if (contractsData.contracts.some((c) => c.contractId === contractId)) {
        return res.status(400).json({ success: false, error: 'Contract already exists' });
      }
      const newContract = {
        name,
        contractId,
        project,
        ownerKey,
        network,
        createdAt: new Date().toISOString(),
        abi: abi || null,
      };
      contractsData.contracts.push(newContract);
      await store.saveContracts(contractsData);
      res.json({ success: true, contract: newContract });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.delete('/api/contracts/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const contractsData = await store.getContracts();
      const index = contractsData.contracts.findIndex((c) => c.contractId === id);
      if (index === -1) {
        return res.status(404).json({ success: false, error: 'Contract not found' });
      }
      contractsData.contracts.splice(index, 1);
      await store.saveContracts(contractsData);
      res.json({ success: true, message: 'Contract deleted successfully' });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post('/api/contracts/parse-abi', (req, res) => {
    const { code } = req.body || {};
    if (!code || typeof code !== 'string') {
      return res.status(400).json({ success: false, error: 'Contract Rust code is required' });
    }
    const abi = parseSorobanAbi(code);
    res.json({ success: true, functions: abi.functions, source: 'deterministic-rust-parser' });
  });

  app.post('/api/contracts/invoke', async (req, res) => {
    try {
      const {
        contractId,
        function: functionName,
        args = [],
        source,
        network = 'testnet',
        simulateOnly = false,
      } = req.body;

      if (!contractId || !functionName || !source) {
        return res.status(400).json({
          success: false,
          error: 'Contract ID, function name, and source account are required',
        });
      }
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(functionName)) {
        return res.status(400).json({ success: false, error: 'Invalid contract function name' });
      }
      if (!isValidNetwork(network)) {
        return res.status(400).json({ success: false, error: 'Unsupported Stellar network' });
      }

      const cliArgs = [
        'contract',
        'invoke',
        '--id',
        String(contractId),
        '--source',
        String(source),
        '--network',
        network,
      ];
      if (simulateOnly) {
        cliArgs.push('--sim-only');
      }
      cliArgs.push('--', functionName);

      if (Array.isArray(args)) {
        args.forEach((arg) => {
          if (arg && typeof arg === 'object' && arg.name) {
            const val = arg.value;
            if (val !== null && val !== undefined && String(val).length > 0) {
              cliArgs.push(`--${String(arg.name)}`, String(val));
            }
          } else if (arg !== null && arg !== undefined && String(arg).length > 0) {
            const s = String(arg);
            cliArgs.push(s.startsWith('--') ? s : `--${s}`);
          }
        });
      } else if (args && typeof args === 'object') {
        Object.entries(args).forEach(([key, val]) => {
          if (val !== null && val !== undefined && String(val).length > 0) {
            cliArgs.push(`--${key}`, String(val));
          }
        });
      }

      const { stdout, stderr } = await cliRunner('stellar', cliArgs);
      if (stderr && stderr.toLowerCase().includes('error:')) {
        throw new Error(stderr);
      }

      let result = stdout.trim();
      const jsonMatch = stdout.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          result = JSON.parse(jsonMatch[0]);
        } catch {
          result = stdout.trim();
        }
      }

      res.json({
        success: true,
        simulated: Boolean(simulateOnly),
        result,
        output: stdout,
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Project lifecycle
  app.get('/api/projects', async (_req, res) => {
    try {
      store.ensureInitialized();
      const entries = await fs.readdir(projectsDir, { withFileTypes: true });
      const projects = entries
        .filter((entry) => entry.isDirectory())
        .map((entry) => ({ name: entry.name }));
      res.json({ success: true, projects });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get('/api/templates', (_req, res) => {
    res.json({ success: true, templates: listTemplates() });
  });

  app.post('/api/projects', async (req, res) => {
    try {
      const { name, template } = req.body;
      if (!isValidProjectName(name)) {
        return res.status(400).json({ success: false, error: 'Valid project name is required' });
      }

      const projectDir = resolveSafePath(projectsDir, name);
      if (fsSync.existsSync(projectDir)) {
        return res.status(400).json({ success: false, error: 'Project already exists' });
      }

      await fs.mkdir(projectDir, { recursive: true });

      const templateFiles = template ? getTemplateFiles(template, name) : null;
      if (templateFiles) {
        for (const [relPath, fileContent] of Object.entries(templateFiles)) {
          const targetPath = resolveSafePath(projectDir, relPath);
          await fs.mkdir(path.dirname(targetPath), { recursive: true });
          await fs.writeFile(targetPath, fileContent);
        }
        return res.json({
          success: true,
          message: `Project created from ${template} template`,
          template,
        });
      }

      try {
        const { stdout } = await cliRunner('stellar', ['contract', 'init', name], {
          cwd: projectsDir,
        });
        const cargoPath = path.join(projectDir, 'Cargo.toml');
        if (fsSync.existsSync(cargoPath)) {
          let cargoContent = await fs.readFile(cargoPath, 'utf8');
          cargoContent = cargoContent.replace(/name\s*=\s*"[^"]+"/, `name = "${name}"`);
          await fs.writeFile(cargoPath, cargoContent);
        }
        return res.json({ success: true, message: 'Project created successfully', output: stdout });
      } catch (cmdError) {
        const fallbackFiles = getTemplateFiles('hello-world', name);
        for (const [relPath, fileContent] of Object.entries(fallbackFiles)) {
          const targetPath = resolveSafePath(projectDir, relPath);
          await fs.mkdir(path.dirname(targetPath), { recursive: true });
          await fs.writeFile(targetPath, fileContent);
        }
        return res.json({
          success: true,
          message: 'Project created with Soroban starter template',
          error: cmdError.message,
        });
      }
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.delete('/api/projects/:name', async (req, res) => {
    try {
      const projectDir = getProjectDir(projectsDir, req.params.name);
      if (!fsSync.existsSync(projectDir)) {
        return res.status(404).json({ success: false, error: 'Project not found' });
      }
      await fs.rm(projectDir, { recursive: true, force: true });
      res.json({ success: true, message: 'Project deleted successfully' });
    } catch (error) {
      handlePathError(res, error);
    }
  });

  app.get('/api/projects/:name/contract-id', async (req, res) => {
    try {
      const projectDir = getProjectDir(projectsDir, req.params.name);
      if (!fsSync.existsSync(projectDir)) {
        return res.status(404).json({ success: false, error: 'Project not found' });
      }
      const contractIdFile = path.join(projectDir, '.stellar', 'contract-id.txt');
      if (!fsSync.existsSync(contractIdFile)) {
        return res.status(404).json({ success: false, error: 'Contract ID not found' });
      }
      const contractId = (await fs.readFile(contractIdFile, 'utf8')).trim();
      res.json({ success: true, contractId });
    } catch (error) {
      handlePathError(res, error);
    }
  });

  app.post('/api/projects/:name/contract-id', async (req, res) => {
    try {
      const { contractId } = req.body;
      if (!contractId) {
        return res.status(400).json({ success: false, error: 'Contract ID is required' });
      }
      const projectDir = getProjectDir(projectsDir, req.params.name);
      if (!fsSync.existsSync(projectDir)) {
        return res.status(404).json({ success: false, error: 'Project not found' });
      }
      const stellarDir = path.join(projectDir, '.stellar');
      await fs.mkdir(stellarDir, { recursive: true });
      await fs.writeFile(path.join(stellarDir, 'contract-id.txt'), contractId.trim());
      res.json({ success: true, message: 'Contract ID saved successfully' });
    } catch (error) {
      handlePathError(res, error);
    }
  });

  app.post('/api/projects/:name/compile', async (req, res) => {
    try {
      const projectDir = getProjectDir(projectsDir, req.params.name);
      if (!fsSync.existsSync(projectDir)) {
        return res.status(404).json({ success: false, error: 'Project not found' });
      }
      if (!fsSync.existsSync(path.join(projectDir, 'Cargo.toml'))) {
        return res.status(400).json({ success: false, error: 'Invalid Rust project. Cargo.toml not found.' });
      }

      const buildResult = await cliRunner('stellar', ['contract', 'build'], { cwd: projectDir });
      const wasmDir = path.join(projectDir, 'target', 'wasm32-unknown-unknown', 'release');
      if (!fsSync.existsSync(wasmDir)) {
        return res.status(500).json({
          success: false,
          error: 'Build successful but WASM directory not found',
          buildOutput: buildResult.stdout,
        });
      }

      const wasmFiles = fsSync.readdirSync(wasmDir).filter((file) => file.endsWith('.wasm'));
      if (wasmFiles.length === 0) {
        return res.status(500).json({
          success: false,
          error: 'Build successful but no WASM files found',
          buildOutput: buildResult.stdout,
        });
      }

      const wasmFileName = wasmFiles[0];
      const wasmPath = path.join(wasmDir, wasmFileName);
      const optimizeResult = await cliRunner(
        'stellar',
        ['contract', 'optimize', '--wasm', wasmPath],
        { cwd: projectDir }
      );
      const wasmStats = await fs.stat(wasmPath).catch(() => ({ size: 0 }));
      const combinedOutput = [buildResult.stdout, buildResult.stderr, optimizeResult.stdout]
        .filter(Boolean)
        .join('\n');

      res.json({
        success: true,
        output: combinedOutput,
        buildOutput: buildResult.stdout,
        optimizeOutput: optimizeResult.stdout,
        wasmFile: wasmFileName,
        wasmSizeBytes: wasmStats.size,
        diagnostics: parseRustDiagnostics(combinedOutput),
      });
    } catch (error) {
      const combinedOutput = [error.stdout, error.stderr, error.message].filter(Boolean).join('\n');
      res.status(500).json({
        success: false,
        error: `Command execution failed: ${error.message}`,
        output: combinedOutput,
        stderr: error.stderr || '',
        diagnostics: parseRustDiagnostics(combinedOutput),
      });
    }
  });

  app.post('/api/projects/:name/test', async (req, res) => {
    try {
      const projectDir = getProjectDir(projectsDir, req.params.name);
      if (!fsSync.existsSync(projectDir)) {
        return res.status(404).json({ success: false, error: 'Project not found' });
      }
      if (!fsSync.existsSync(path.join(projectDir, 'Cargo.toml'))) {
        return res.status(400).json({ success: false, error: 'Invalid Rust project. Cargo.toml not found.' });
      }

      try {
        const result = await cliRunner('cargo', ['test'], { cwd: projectDir });
        const combined = `${result.stdout || ''}\n${result.stderr || ''}`.trim();
        const parsed = parseCargoTestOutput(combined);
        return res.json({
          success: true,
          output: combined,
          summary: parsed.summary,
          cases: parsed.cases,
        });
      } catch (cmdError) {
        const combined = `${cmdError.stdout || ''}\n${cmdError.stderr || cmdError.message}`.trim();
        const parsed = parseCargoTestOutput(combined);
        return res.status(400).json({
          success: false,
          error: 'Contract tests failed',
          output: combined,
          summary: parsed.summary,
          cases: parsed.cases,
          diagnostics: parseRustDiagnostics(combined),
        });
      }
    } catch (error) {
      handlePathError(res, error);
    }
  });

  app.post('/api/projects/:name/deploy', async (req, res) => {
    try {
      const { name } = req.params;
      const { source, network = 'testnet' } = req.body;
      if (!source || !isValidNetwork(network)) {
        return res.status(400).json({ success: false, error: 'Valid source account and network are required' });
      }

      const projectDir = getProjectDir(projectsDir, name);
      const wasmDir = path.join(projectDir, 'target', 'wasm32-unknown-unknown', 'release');
      if (!fsSync.existsSync(wasmDir)) {
        return res.status(400).json({
          success: false,
          error: 'WASM directory not found. Compile the contract first.',
        });
      }

      const wasmFiles = fsSync.readdirSync(wasmDir).filter((file) => file.endsWith('.wasm'));
      if (wasmFiles.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'No WASM files found. Compile the contract first.',
        });
      }

      const wasmFileName = wasmFiles[0];
      const wasmPath = path.join(wasmDir, wasmFileName);
      const deployResult = await cliRunner(
        'stellar',
        ['contract', 'deploy', '--wasm', wasmPath, '--source', source, '--network', network, '--alias', name],
        { cwd: projectDir }
      );

      const output = deployResult.stdout;
      const match = output.match(/Contract ID: ([A-Z0-9]+)/) || output.trim().match(/^([A-Z0-9]{56})$/);
      const contractId = match ? match[1] : null;
      if (!contractId) {
        return res.status(500).json({
          success: false,
          error: 'Failed to extract contract ID from deployment output',
          output,
        });
      }

      const stellarDir = path.join(projectDir, '.stellar');
      await fs.mkdir(stellarDir, { recursive: true });
      await fs.writeFile(path.join(stellarDir, 'contract-id.txt'), contractId);
      await fs.writeFile(
        path.join(projectDir, 'contractid.json'),
        JSON.stringify({ contractId, network, deployedAt: new Date().toISOString(), source }, null, 2)
      );

      const contractsData = await store.getContracts();
      const newContract = {
        name,
        contractId,
        project: name,
        ownerKey: source,
        network,
        createdAt: new Date().toISOString(),
      };
      const existingIndex = contractsData.contracts.findIndex((c) => c.contractId === contractId);
      if (existingIndex >= 0) {
        contractsData.contracts[existingIndex] = newContract;
      } else {
        contractsData.contracts.push(newContract);
      }
      await store.saveContracts(contractsData);

      res.json({ success: true, output, contractId, wasmFile: wasmFileName });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Project-wide filename and content search
  app.get('/api/projects/:name/search', async (req, res) => {
    try {
      const query = String(req.query.q || '').trim().toLowerCase();
      if (!query) {
        return res.status(400).json({ success: false, error: 'Query parameter q is required' });
      }
      const projectDir = getProjectDir(projectsDir, req.params.name);
      if (!fsSync.existsSync(projectDir)) {
        return res.status(404).json({ success: false, error: 'Project not found' });
      }

      const results = [];
      const walk = async (dir, basePath = '') => {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name === 'node_modules' || entry.name === 'target' || entry.name === '.git') {
            continue;
          }
          const fullPath = path.join(dir, entry.name);
          const relPath = (basePath ? `${basePath}/${entry.name}` : entry.name).replace(/\\/g, '/');

          if (entry.isDirectory()) {
            await walk(fullPath, relPath);
            continue;
          }

          const stat = await fs.stat(fullPath);
          if (stat.size > 512 * 1024) continue;

          const pathMatch = relPath.toLowerCase().includes(query);
          const text = await fs.readFile(fullPath, 'utf8').catch(() => '');
          const lines = text.split(/\r?\n/);
          const matches = [];
          lines.forEach((lineText, idx) => {
            if (lineText.toLowerCase().includes(query) && matches.length < 25) {
              matches.push({ line: idx + 1, preview: lineText.trim().slice(0, 140) });
            }
          });

          if (pathMatch || matches.length > 0) {
            results.push({ path: relPath, pathMatch, matches });
          }
        }
      };

      await walk(projectDir);
      res.json({ success: true, query, results });
    } catch (error) {
      handlePathError(res, error);
    }
  });

  // Workspace file trees & file CRUD
  app.get('/api/projects/:name/structure', async (req, res) => {
    try {
      const projectDir = getProjectDir(projectsDir, req.params.name);
      if (!fsSync.existsSync(projectDir)) {
        return res.status(404).json({ success: false, error: 'Project not found' });
      }

      const buildDirTree = async (dir, basePath = '') => {
        const result = {};
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const relativePath = path.join(basePath, entry.name);
          if (entry.isDirectory()) {
            if (entry.name === 'node_modules' || entry.name === 'target') {
              result[entry.name] = { type: 'folder', children: {}, skip: true };
            } else {
              result[entry.name] = {
                type: 'folder',
                children: await buildDirTree(path.join(dir, entry.name), relativePath),
              };
            }
          } else {
            const stat = await fs.stat(path.join(dir, entry.name));
            result[entry.name] = {
              type: 'file',
              path: relativePath,
              size: stat.size,
              extension: path.extname(entry.name).slice(1),
            };
          }
        }
        return result;
      };

      const structure = await buildDirTree(projectDir);
      res.json({ success: true, structure });
    } catch (error) {
      handlePathError(res, error);
    }
  });

  app.get('/api/projects/:name/files', async (req, res) => {
    try {
      const projectDir = getProjectDir(projectsDir, req.params.name);
      if (!fsSync.existsSync(projectDir)) {
        return res.status(404).json({ success: false, error: 'Project not found' });
      }

      const buildUITree = async (dirPath, basePath = '') => {
        const result = [];
        const entries = await fs.readdir(dirPath, { withFileTypes: true });
        for (const entry of entries) {
          const entryPath = path.join(dirPath, entry.name);
          const relativePath = path.join(basePath, entry.name);
          if (entry.isDirectory()) {
            if (entry.name === 'node_modules' || entry.name === 'target') continue;
            result.push({
              name: entry.name,
              type: 'folder',
              children: await buildUITree(entryPath, relativePath),
            });
          } else {
            result.push({ name: entry.name, type: 'file', path: relativePath });
          }
        }
        return result;
      };

      const structure = await buildUITree(projectDir);
      res.json({ success: true, structure });
    } catch (error) {
      handlePathError(res, error);
    }
  });

  app.get('/api/projects/:name/files/:filePath(*)', async (req, res) => {
    try {
      const { filePath } = req.params;
      if (!filePath) {
        return res.status(400).json({ success: false, error: 'File path is required' });
      }
      const projectDir = getProjectDir(projectsDir, req.params.name);
      const fullPath = resolveSafePath(projectDir, filePath);

      if (!fsSync.existsSync(fullPath)) {
        return res.status(404).json({ success: false, error: 'File not found' });
      }
      const stat = await fs.stat(fullPath);
      if (stat.isDirectory()) {
        return res.status(400).json({ success: false, error: 'Path is a directory, not a file' });
      }
      if (stat.size > 1024 * 1024 * 5) {
        return res.status(413).json({ success: false, error: 'File too large to read' });
      }
      const content = await fs.readFile(fullPath, 'utf8');
      res.json({ success: true, content });
    } catch (error) {
      handlePathError(res, error);
    }
  });

  app.post('/api/projects/:name/files/create', async (req, res) => {
    try {
      const { path: filePath, content = '' } = req.body;
      if (!filePath) {
        return res.status(400).json({ success: false, error: 'File path is required' });
      }
      const projectDir = getProjectDir(projectsDir, req.params.name);
      const fullPath = resolveSafePath(projectDir, filePath);
      if (fsSync.existsSync(fullPath)) {
        return res.status(409).json({ success: false, error: 'File already exists' });
      }
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, content);
      res.json({ success: true, message: 'File created successfully' });
    } catch (error) {
      handlePathError(res, error);
    }
  });

  app.post('/api/projects/:name/files/:filePath(*)', async (req, res) => {
    try {
      const { filePath } = req.params;
      const { content = '' } = req.body;
      if (!filePath) {
        return res.status(400).json({ success: false, error: 'File path is required' });
      }
      const projectDir = getProjectDir(projectsDir, req.params.name);
      const fullPath = resolveSafePath(projectDir, filePath);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, content);
      res.json({ success: true, message: 'File saved successfully' });
    } catch (error) {
      handlePathError(res, error);
    }
  });

  app.post('/api/projects/:name/directories/:folderPath(*)', async (req, res) => {
    try {
      const { folderPath } = req.params;
      if (!folderPath) {
        return res.status(400).json({ success: false, error: 'Folder path is required' });
      }
      const projectDir = getProjectDir(projectsDir, req.params.name);
      const fullPath = resolveSafePath(projectDir, folderPath);
      await fs.mkdir(fullPath, { recursive: true });
      res.json({ success: true, message: 'Folder created successfully' });
    } catch (error) {
      handlePathError(res, error);
    }
  });

  app.delete('/api/projects/:name/files/:itemPath(*)', async (req, res) => {
    try {
      const { itemPath } = req.params;
      if (!itemPath) {
        return res.status(400).json({ success: false, error: 'Item path is required' });
      }
      const projectDir = getProjectDir(projectsDir, req.params.name);
      const fullPath = resolveSafePath(projectDir, itemPath);
      if (!fsSync.existsSync(fullPath)) {
        return res.status(404).json({ success: false, error: 'Item not found' });
      }
      const stat = await fs.stat(fullPath);
      if (stat.isDirectory()) {
        await fs.rm(fullPath, { recursive: true, force: true });
        return res.json({ success: true, message: 'Folder deleted successfully' });
      }
      await fs.unlink(fullPath);
      res.json({ success: true, message: 'File deleted successfully' });
    } catch (error) {
      handlePathError(res, error);
    }
  });

  app.put('/api/projects/:name/files/:oldPath(*)', async (req, res) => {
    try {
      const { oldPath } = req.params;
      const { newName } = req.body;
      if (!oldPath || !newName) {
        return res.status(400).json({ success: false, error: 'Both old path and new name are required' });
      }
      const projectDir = getProjectDir(projectsDir, req.params.name);
      const fullOldPath = resolveSafePath(projectDir, oldPath);
      const fullNewPath = resolveSafePath(projectDir, path.join(path.dirname(oldPath), newName));

      if (!fsSync.existsSync(fullOldPath)) {
        return res.status(404).json({ success: false, error: 'Source item not found' });
      }
      if (fsSync.existsSync(fullNewPath)) {
        return res.status(409).json({ success: false, error: 'Destination already exists' });
      }
      await fs.rename(fullOldPath, fullNewPath);
      res.json({ success: true, message: 'Item renamed successfully' });
    } catch (error) {
      handlePathError(res, error);
    }
  });

  return app;
};

if (require.main === module) {
  const app = createApp();
  const PORT = process.env.PORT || 5001;
  app.listen(PORT, () => {
    console.log(`NovaOrbit server running on port ${PORT}`);
  });
}

module.exports = { createApp };
