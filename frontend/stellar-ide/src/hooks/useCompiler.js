import { useState, useCallback } from 'react';
import {
  compileProject,
  runProjectTests,
  deployProject,
  parseRustDiagnostics,
} from '../services/compiler.js';

/**
 * React hook for compiling, testing, and deploying Soroban smart contracts.
 */
export const useCompiler = () => {
  const [isCompiling, setIsCompiling] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isDeploying, setIsDeploying] = useState(false);
  const [diagnostics, setDiagnostics] = useState([]);
  const [lastOutput, setLastOutput] = useState('');
  const [testResults, setTestResults] = useState(null);
  const [error, setError] = useState(null);

  const compile = useCallback(async (projectName) => {
    if (!projectName) return null;
    setIsCompiling(true);
    setError(null);
    try {
      const result = await compileProject(projectName);
      setDiagnostics(result.diagnostics || []);
      setLastOutput(result.output || 'Compilation succeeded.');
      return result;
    } catch (err) {
      const payload = err.payload || {};
      const rawOutput = payload.details || payload.output || err.message || '';
      const parsed =
        Array.isArray(payload.diagnostics) && payload.diagnostics.length > 0
          ? payload.diagnostics
          : parseRustDiagnostics(rawOutput);
      setDiagnostics(parsed);
      setLastOutput(rawOutput);
      setError(err.message);
      throw err;
    } finally {
      setIsCompiling(false);
    }
  }, []);

  const runTests = useCallback(async (projectName) => {
    if (!projectName) return null;
    setIsTesting(true);
    setError(null);
    try {
      const result = await runProjectTests(projectName);
      setTestResults(result);
      setLastOutput(result.output || '');
      return result;
    } catch (err) {
      const payload = err.payload || {};
      setLastOutput(payload.output || payload.details || err.message || '');
      setError(err.message);
      throw err;
    } finally {
      setIsTesting(false);
    }
  }, []);

  const deploy = useCallback(async ({ projectName, network = 'testnet', sourceAccount }) => {
    if (!projectName) return null;
    setIsDeploying(true);
    setError(null);
    try {
      const result = await deployProject({ projectName, network, sourceAccount });
      setLastOutput(result.output || `Deployed: ${result.contractId}`);
      return result;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setIsDeploying(false);
    }
  }, []);

  const clearDiagnostics = useCallback(() => {
    setDiagnostics([]);
    setError(null);
  }, []);

  return {
    isCompiling,
    isTesting,
    isDeploying,
    diagnostics,
    lastOutput,
    testResults,
    error,
    compile,
    runTests,
    deploy,
    clearDiagnostics,
  };
};

export default useCompiler;
