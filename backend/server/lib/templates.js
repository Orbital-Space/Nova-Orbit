const CARGO_TOML_TEMPLATE = (name) => `[package]
name = "${name}"
version = "0.1.0"
edition = "2021"

[lib]
crate-type = ["cdylib"]

[dependencies]
soroban-sdk = "22.0.0"

[dev-dependencies]
soroban-sdk = { version = "22.0.0", features = ["testutils"] }

[profile.release]
opt-level = "z"
overflow-checks = true
debug = 0
strip = "symbols"
debug-assertions = false
panic = "abort"
codegen-units = 1
lto = true
`;

const TEMPLATES = {
  'hello-world': {
    id: 'hello-world',
    name: 'Hello World',
    description: 'Minimal Soroban greeting contract with unit tests',
    files: {
      'src/lib.rs': `#![no_std]
use soroban_sdk::{contract, contractimpl, symbol_short, vec, Env, Symbol, Vec};

#[contract]
pub struct HelloContract;

#[contractimpl]
impl HelloContract {
    pub fn hello(env: Env, to: Symbol) -> Vec<Symbol> {
        vec![&env, symbol_short!("Hello"), to]
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{symbol_short, vec, Env};

    #[test]
    fn test_hello() {
        let env = Env::default();
        let contract_id = env.register(HelloContract, ());
        let client = HelloContractClient::new(&env, &contract_id);

        let words = client.hello(&symbol_short!("Orbit"));
        assert_eq!(words, vec![&env, symbol_short!("Hello"), symbol_short!("Orbit")]);
    }
}
`,
    },
  },
  counter: {
    id: 'counter',
    name: 'Persistent Counter',
    description: 'Instance-storage counter with increment, reset, and TTL extension',
    files: {
      'src/lib.rs': `#![no_std]
use soroban_sdk::{contract, contractimpl, symbol_short, Env, Symbol};

const COUNTER: Symbol = symbol_short!("COUNTER");

#[contract]
pub struct CounterContract;

#[contractimpl]
impl CounterContract {
    pub fn increment(env: Env) -> u32 {
        let mut count: u32 = env.storage().instance().get(&COUNTER).unwrap_or(0);
        count = count.saturating_add(1);
        env.storage().instance().set(&COUNTER, &count);
        env.storage().instance().extend_ttl(100, 100);
        count
    }

    pub fn get(env: Env) -> u32 {
        env.storage().instance().get(&COUNTER).unwrap_or(0)
    }

    pub fn reset(env: Env) -> u32 {
        env.storage().instance().set(&COUNTER, &0u32);
        0
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::Env;

    #[test]
    fn test_increment_and_reset() {
        let env = Env::default();
        let contract_id = env.register(CounterContract, ());
        let client = CounterContractClient::new(&env, &contract_id);

        assert_eq!(client.get(), 0);
        assert_eq!(client.increment(), 1);
        assert_eq!(client.increment(), 2);
        assert_eq!(client.reset(), 0);
    }
}
`,
    },
  },
  token: {
    id: 'token',
    name: 'Token Vault',
    description: 'Simple token balance & transfer contract using Soroban storage',
    files: {
      'src/lib.rs': `#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, Address, Env};

#[contracttype]
pub enum DataKey {
    Balance(Address),
}

#[contract]
pub struct TokenVaultContract;

#[contractimpl]
impl TokenVaultContract {
    pub fn mint(env: Env, to: Address, amount: i128) -> i128 {
        assert!(amount > 0, "amount must be positive");
        let key = DataKey::Balance(to.clone());
        let balance: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        let updated = balance.checked_add(amount).expect("balance overflow");
        env.storage().persistent().set(&key, &updated);
        updated
    }

    pub fn balance(env: Env, account: Address) -> i128 {
        env.storage().persistent().get(&DataKey::Balance(account)).unwrap_or(0)
    }

    pub fn transfer(env: Env, from: Address, to: Address, amount: i128) {
        from.require_auth();
        assert!(amount > 0, "amount must be positive");
        let from_key = DataKey::Balance(from);
        let to_key = DataKey::Balance(to);

        let from_bal: i128 = env.storage().persistent().get(&from_key).unwrap_or(0);
        assert!(from_bal >= amount, "insufficient balance");

        let to_bal: i128 = env.storage().persistent().get(&to_key).unwrap_or(0);
        env.storage().persistent().set(&from_key, &(from_bal - amount));
        env.storage().persistent().set(&to_key, &(to_bal + amount));
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::testutils::Address as _;
    use soroban_sdk::Env;

    #[test]
    fn test_mint_and_transfer() {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = env.register(TokenVaultContract, ());
        let client = TokenVaultContractClient::new(&env, &contract_id);

        let alice = Address::generate(&env);
        let bob = Address::generate(&env);

        client.mint(&alice, &500);
        client.transfer(&alice, &bob, &200);
        assert_eq!(client.balance(&alice), 300);
        assert_eq!(client.balance(&bob), 200);
    }
}
`,
    },
  },
  escrow: {
    id: 'escrow',
    name: 'Escrow Contract',
    description: 'Two-party conditional escrow with authorization checks',
    files: {
      'src/lib.rs': `#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, symbol_short, Address, Env, Symbol};

const STATE_KEY: Symbol = symbol_short!("ESCROW");

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EscrowState {
    pub depositor: Address,
    pub beneficiary: Address,
    pub amount: i128,
    pub released: bool,
}

#[contract]
pub struct EscrowContract;

#[contractimpl]
impl EscrowContract {
    pub fn initialize(env: Env, depositor: Address, beneficiary: Address, amount: i128) {
        depositor.require_auth();
        assert!(amount > 0, "amount must be positive");
        let state = EscrowState {
            depositor,
            beneficiary,
            amount,
            released: false,
        };
        env.storage().instance().set(&STATE_KEY, &state);
    }

    pub fn release(env: Env) -> EscrowState {
        let mut state: EscrowState = env
            .storage()
            .instance()
            .get(&STATE_KEY)
            .expect("escrow not initialized");
        state.depositor.require_auth();
        assert!(!state.released, "already released");
        state.released = true;
        env.storage().instance().set(&STATE_KEY, &state);
        state
    }
}
`,
    },
  },
};

const listTemplates = () =>
  Object.values(TEMPLATES).map(({ id, name, description }) => ({ id, name, description }));

const getTemplateFiles = (templateId, projectName) => {
  const chosen = TEMPLATES[templateId] || null;
  if (!chosen) return null;
  return {
    'Cargo.toml': CARGO_TOML_TEMPLATE(projectName),
    'README.md': `# ${projectName}\n\nGenerated with NovaOrbit (${chosen.name} template).\n`,
    ...chosen.files,
  };
};

module.exports = {
  TEMPLATES,
  listTemplates,
  getTemplateFiles,
};
