const test = require('node:test');
const assert = require('node:assert/strict');

const { parseRustDiagnostics, parseCargoTestOutput } = require('../lib/diagnostics');
const { parseSorobanAbi } = require('../lib/abiParser');
const { listTemplates, getTemplateFiles } = require('../lib/templates');

test('parseRustDiagnostics extracts structured compiler errors and warnings', () => {
  const sample = `
error[E0425]: cannot find value \`x\` in this scope
 --> src/lib.rs:14:9
  |
14 |         x + 1
  |         ^ not found in this scope

warning: unused variable: \`tmp\`
 --> src/lib.rs:8:13
`;
  const parsed = parseRustDiagnostics(sample);
  assert.equal(parsed.length, 2);
  assert.deepEqual(parsed[0], {
    severity: 'error',
    code: 'E0425',
    message: 'cannot find value `x` in this scope',
    file: 'src/lib.rs',
    line: 14,
    column: 9,
  });
  assert.equal(parsed[1].severity, 'warning');
  assert.equal(parsed[1].line, 8);
});

test('parseCargoTestOutput extracts summary and individual cases', () => {
  const sample = `
running 2 tests
test test::test_hello ... ok
test test::test_edge ... FAILED

test result: FAILED. 1 passed; 1 failed; 0 ignored; 0 measured; 0 filtered out
`;
  const { summary, cases } = parseCargoTestOutput(sample);
  assert.equal(cases.length, 2);
  assert.equal(summary.outcome, 'FAILED');
  assert.equal(summary.passed, 1);
  assert.equal(summary.failed, 1);
});

test('parseSorobanAbi extracts #[contractimpl] public methods and generic parameter types', () => {
  const rust = `
#[contractimpl]
impl TokenContract {
    pub fn transfer(env: Env, from: Address, to: Address, amounts: Map<Address, i128>) -> bool {
        true
    }
    fn helper_private(env: Env) {}
    pub fn ping(env: Env) {}
}
`;
  const { functions } = parseSorobanAbi(rust);
  assert.equal(functions.length, 2);
  assert.equal(functions[0].name, 'transfer');
  assert.equal(functions[0].returns, 'bool');
  assert.deepEqual(functions[0].parameters, [
    { name: 'from', type: 'Address' },
    { name: 'to', type: 'Address' },
    { name: 'amounts', type: 'Map<Address, i128>' },
  ]);
  assert.equal(functions[1].name, 'ping');
  assert.equal(functions[1].returns, 'void');
  assert.deepEqual(functions[1].parameters, []);
});

test('templates module provides valid Soroban starter files', () => {
  const templates = listTemplates();
  assert.ok(templates.some((t) => t.id === 'counter'));
  const files = getTemplateFiles('counter', 'my-counter');
  assert.ok(files['Cargo.toml'].includes('name = "my-counter"'));
  assert.ok(files['src/lib.rs'].includes('CounterContract'));
});
