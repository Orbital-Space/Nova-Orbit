import asyncio
import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import config
import functioniser_agent
import offline_advisor
import security_agent
import test_gen_agent
import utils
import validate_request


SAMPLE_CONTRACT = """#![no_std]
use soroban_sdk::{contract, contractimpl, Address, Env, Map};

#[contract]
pub struct VaultContract;

#[contractimpl]
impl VaultContract {
    pub fn deposit(env: Env, from: Address, amounts: Map<Address, i128>) -> i128 {
        from.require_auth();
        env.storage().persistent().set(&from, &amounts);
        env.storage().persistent().extend_ttl(100, 200);
        100
    }
}
"""


class AgentBackendTests(unittest.TestCase):
    def test_deterministic_functioniser_preserves_generics_and_drops_env(self):
        res = functioniser_agent.parse_contract_abi_deterministic(SAMPLE_CONTRACT)
        self.assertEqual(res["source"], "deterministic-fallback")
        self.assertEqual(len(res["functions"]), 1)
        fn = res["functions"][0]
        self.assertEqual(fn["name"], "deposit")
        self.assertEqual(fn["returns"], "i128")
        self.assertEqual(
            fn["parameters"],
            [
                {"name": "from", "type": "Address"},
                {"name": "amounts", "type": "Map<Address, i128>"},
            ],
        )

    def test_security_auditor_detects_missing_auth_and_unwrap(self):
        unsafe = """
pub fn withdraw(env: Env, to: Address, amount: i128) -> i128 {
    let cur: i128 = env.storage().persistent().get(&to).unwrap();
    let next = cur - amount;
    env.storage().persistent().set(&to, &next);
    next
}
"""
        audit = security_agent.static_security_audit(unsafe)
        rules = {f["rule"] for f in audit["findings"]}
        self.assertIn("missing-no-std", rules)
        self.assertIn("unchecked-unwrap", rules)
        self.assertIn("missing-require-auth", rules)
        self.assertIn("missing-extend-ttl", rules)
        self.assertLess(audit["score"], 80)

        clean_audit = security_agent.static_security_audit(SAMPLE_CONTRACT)
        self.assertEqual(clean_audit["score"], 100)
        self.assertEqual(clean_audit["findings"], [])

    def test_test_generator_scaffolds_rust_tests(self):
        res = test_gen_agent.generate_tests_deterministic(SAMPLE_CONTRACT)
        self.assertEqual(res["contract"], "VaultContract")
        self.assertEqual(res["test_count"], 1)
        self.assertIn("#[cfg(test)]", res["tests"])
        self.assertIn("fn test_deposit()", res["tests"])
        self.assertIn("Address::generate(&env)", res["tests"])

    def test_heuristic_routing_and_offline_advisor(self):
        route_swap = validate_request._heuristic_route("build atomic swap contract")
        self.assertEqual(route_swap.expected_field, "atomic_swap")

        route_storage = validate_request._heuristic_route("persist counter in storage")
        self.assertEqual(route_storage.expected_field, "storage")

        debug_tip = offline_advisor.advise_offline("debugging", SAMPLE_CONTRACT, "cannot find type Address")
        self.assertIn("soroban_sdk", debug_tip)

    def test_query_handler_never_returns_none_on_missing_copilot_markers(self):
        async def run():
            res = await utils.query_handler("copilot", "pub fn ping(env: Env) {}", "Explain")
            self.assertIsInstance(res, dict)
            self.assertIn("agent_response", res)
            self.assertTrue(len(res["agent_response"]) > 0)

            exp = await utils.query_handler("explanation", SAMPLE_CONTRACT, "Summarize")
            self.assertIn("deposit", exp["agent_response"])

        asyncio.run(run())


if __name__ == "__main__":
    unittest.main()
