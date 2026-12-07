/**
 * Deterministic Rust `#[contractimpl]` parser for extracting Soroban contract ABI metadata
 * without requiring an external LLM API call.
 */

const splitTopLevelArgs = (raw = '') => {
  const result = [];
  let current = '';
  let angleDepth = 0;
  let parenDepth = 0;
  let bracketDepth = 0;

  for (const ch of raw) {
    if (ch === '<') angleDepth += 1;
    else if (ch === '>') angleDepth = Math.max(0, angleDepth - 1);
    else if (ch === '(') parenDepth += 1;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '[') bracketDepth += 1;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);

    if (ch === ',' && angleDepth === 0 && parenDepth === 0 && bracketDepth === 0) {
      if (current.trim()) result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) result.push(current.trim());
  return result;
};

const extractContractImplBlocks = (code) => {
  const blocks = [];
  const marker = /#\[contractimpl\]\s*impl(?:\s*<[^>]+>)?\s+[A-Za-z0-9_]+\s*\{/g;
  let match;

  while ((match = marker.exec(code)) !== null) {
    const startBrace = code.indexOf('{', match.index);
    if (startBrace === -1) continue;

    let depth = 1;
    let i = startBrace + 1;
    while (i < code.length && depth > 0) {
      if (code[i] === '{') depth += 1;
      else if (code[i] === '}') depth -= 1;
      i += 1;
    }
    blocks.push(code.slice(startBrace + 1, i - 1));
  }

  return blocks.length > 0 ? blocks : [code];
};

const parseSorobanAbi = (code = '') => {
  if (!code || typeof code !== 'string') {
    return { functions: [] };
  }

  // Strip line comments so commented-out signatures are ignored
  const cleaned = code.replace(/\/\/[^\n]*/g, '');
  const blocks = extractContractImplBlocks(cleaned);
  const functions = [];

  const fnRegex = /pub\s+fn\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([\s\S]*?)\)\s*(?:->\s*([^\s{]+(?:\s*<[^>]+>)?))?\s*\{/g;

  for (const block of blocks) {
    let fnMatch;
    while ((fnMatch = fnRegex.exec(block)) !== null) {
      const name = fnMatch[1];
      const rawParams = fnMatch[2];
      const rawReturn = fnMatch[3] ? fnMatch[3].trim() : 'void';

      const parameters = splitTopLevelArgs(rawParams)
        .map((segment) => {
          const colonIdx = segment.indexOf(':');
          if (colonIdx === -1) return null;
          const paramName = segment.slice(0, colonIdx).replace(/^mut\s+/, '').trim();
          const paramType = segment.slice(colonIdx + 1).replace(/\s+/g, ' ').trim();
          return { name: paramName, type: paramType };
        })
        .filter(Boolean)
        .filter((param) => param.name !== 'env' && param.type !== 'Env' && param.type !== '&Env');

      functions.push({
        name,
        parameters,
        returns: rawReturn === '()' ? 'void' : rawReturn,
      });
    }
  }

  return { functions };
};

module.exports = { parseSorobanAbi };
