export const DEFAULT_EDITOR_SETTINGS = {
  fontSize: 14,
  tabSize: 2,
  autoSave: true,
  wordWrap: 'off',
  minimap: true,
  lineNumbers: true,
  formatOnSave: false,
};

export const EDITOR_FONT_SIZES = [12, 13, 14, 16, 18, 20];
export const EDITOR_TAB_SIZES = [2, 4];

export const LANGUAGE_BY_EXTENSION = {
  rs: 'rust',
  js: 'javascript',
  jsx: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  json: 'json',
  md: 'markdown',
  toml: 'toml',
  yaml: 'yaml',
  yml: 'yaml',
  html: 'html',
  css: 'css',
  txt: 'plaintext',
};

export const SOROBAN_SNIPPETS = [
  {
    label: 'soroban_sdk',
    documentation: 'The Soroban SDK for building Stellar smart contracts',
    insertText: 'soroban_sdk',
    isSnippet: false,
  },
  {
    label: '#[contractimpl]',
    documentation: 'Implements a Soroban contract with public methods',
    insertText: '#[contractimpl]\nimpl ${1:Contract} {\n    $0\n}',
    isSnippet: true,
  },
  {
    label: '#[contracttype]',
    documentation: 'Marks a struct or enum as serializable for Soroban storage',
    insertText: '#[contracttype]\n#[derive(Clone, Debug, Eq, PartialEq)]\npub struct ${1:TypeName} {\n    $0\n}',
    isSnippet: true,
  },
  {
    label: '#[contracterror]',
    documentation: 'Defines custom typed contract errors',
    insertText: '#[contracterror]\n#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]\n#[repr(u32)]\npub enum ${1:ContractError} {\n    ${2:Unauthorized} = 1,\n}',
    isSnippet: true,
  },
  {
    label: 'use soroban_sdk',
    documentation: 'Import common Soroban SDK primitives',
    insertText: 'use soroban_sdk::{${1:contract, contractimpl, Env, Address, Symbol}};\n$0',
    isSnippet: true,
  },
  {
    label: 'pub fn',
    documentation: 'Define a public contract method',
    insertText: 'pub fn ${1:method_name}(env: Env${2:, arg: Symbol}) -> ${3:Symbol} {\n    $0\n}',
    isSnippet: true,
  },
];

export const getLanguageForFile = (filePath = '') => {
  const ext = filePath.split('.').pop()?.toLowerCase() || '';
  return LANGUAGE_BY_EXTENSION[ext] || 'plaintext';
};
