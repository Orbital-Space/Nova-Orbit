const HEADER_REGEX = /^(error|warning)(?:\[([^\]]+)\])?:\s+(.+)$/;
const LOCATION_REGEX = /^\s*-->\s+(.+):(\d+):(\d+)\s*$/;
const TEST_RESULT_REGEX = /test result:\s+(\w+)\.\s+(\d+)\s+passed;\s+(\d+)\s+failed;\s+(\d+)\s+ignored/;

/**
 * Parse Cargo / rustc stderr output into structured diagnostic records.
 */
const parseRustDiagnostics = (output = '') => {
  if (!output || typeof output !== 'string') return [];
  const lines = output.split(/\r?\n/);
  const diagnostics = [];

  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(HEADER_REGEX);
    if (!match) continue;
    const [, severity, code, message] = match;
    if (message.startsWith('could not compile') || message.startsWith('aborting due to')) {
      continue;
    }

    let file = null;
    let line = 1;
    let column = 1;
    for (let lookahead = i + 1; lookahead <= Math.min(i + 4, lines.length - 1); lookahead += 1) {
      const loc = lines[lookahead].match(LOCATION_REGEX);
      if (loc) {
        file = loc[1].replace(/\\/g, '/');
        line = Number.parseInt(loc[2], 10) || 1;
        column = Number.parseInt(loc[3], 10) || 1;
        break;
      }
    }

    diagnostics.push({
      severity: severity === 'error' ? 'error' : 'warning',
      code: code || null,
      message: message.trim(),
      file,
      line,
      column,
    });
  }

  return diagnostics;
};

/**
 * Parse `cargo test` stdout/stderr summary counts and individual test lines.
 */
const parseCargoTestOutput = (output = '') => {
  const cases = [];
  const lines = String(output).split(/\r?\n/);
  for (const line of lines) {
    const caseMatch = line.match(/^test\s+([\w:]+)\s+\.\.\.\s+(\w+)/);
    if (caseMatch) {
      cases.push({ name: caseMatch[1], status: caseMatch[2] });
    }
  }

  const summaryMatch = String(output).match(TEST_RESULT_REGEX);
  const summary = summaryMatch
    ? {
        outcome: summaryMatch[1],
        passed: Number.parseInt(summaryMatch[2], 10),
        failed: Number.parseInt(summaryMatch[3], 10),
        ignored: Number.parseInt(summaryMatch[4], 10),
      }
    : {
        outcome: cases.some((c) => c.status === 'FAILED') ? 'FAILED' : 'ok',
        passed: cases.filter((c) => c.status === 'ok').length,
        failed: cases.filter((c) => c.status === 'FAILED').length,
        ignored: cases.filter((c) => c.status === 'ignored').length,
      };

  return { summary, cases };
};

module.exports = {
  parseRustDiagnostics,
  parseCargoTestOutput,
};
