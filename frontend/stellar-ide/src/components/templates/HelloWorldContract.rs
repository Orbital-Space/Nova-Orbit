#![no_std]
use soroban_sdk::{contract, contractimpl, symbol_short, vec, Env, Symbol, Vec};

/// Starter Soroban Hello World contract scaffolded by NovaOrbit IDE.
#[contract]
pub struct HelloWorldContract;

#[contractimpl]
impl HelloWorldContract {
    /// Returns a two-element symbol vector `[Hello, <to>]`.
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
        let contract_id = env.register(HelloWorldContract, ());
        let client = HelloWorldContractClient::new(&env, &contract_id);
        let words = client.hello(&symbol_short!("Orbit"));
        assert_eq!(words, vec![&env, symbol_short!("Hello"), symbol_short!("Orbit")]);
    }
}
