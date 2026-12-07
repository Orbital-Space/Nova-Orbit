"""Generates Soroban Rust unit test suites (`#[cfg(test)]`) from contract code."""

import re
from config import DEFAULT_MODEL, get_groq_client
from functioniser_agent import parse_contract_abi_deterministic


def _default_arg_expr(rust_type: str, idx: int) -> str:
    t = rust_type.strip()
    if "Address" in t:
        return f"&Address::generate(&env)"
    if "Symbol" in t:
        return f'&symbol_short!("arg{idx}")'
    if "String" in t:
        return '&String::from_str(&env, "sample")'
    if "bool" == t:
        return "&true"
    if any(num in t for num in ("i128", "u128", "i64", "u64", "i32", "u32")):
        return f"&1{t if t in ('u32', 'i32', 'u64', 'i64', 'u128', 'i128') else ''}"
    return f"&Default::default()"


def generate_tests_deterministic(code: str) -> dict:
    """Scaffold Soroban unit test module using parsed #[contractimpl] signatures."""
    contract_match = re.search(r"#\[contract\]\s*pub\s+struct\s+([A-Za-z0-9_]+)", code or "")
    contract_name = contract_match.group(1) if contract_match else "Contract"
    client_name = f"{contract_name}Client"

    abi = parse_contract_abi_deterministic(code or "")
    functions = abi.get("functions", [])

    test_fns = []
    for fn in functions:
        args_list = [_default_arg_expr(p["type"], i) for i, p in enumerate(fn.get("parameters", []))]
        call_expr = f"client.{fn['name']}({', '.join(args_list)});"
        test_fns.append(
            f"""    #[test]
    fn test_{fn['name']}() {{
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = env.register({contract_name}, ());
        let client = {client_name}::new(&env, &contract_id);
        let _result = {call_expr}
    }}"""
        )

    if not test_fns:
        test_fns.append(
            f"""    #[test]
    fn test_contract_registration() {{
        let env = Env::default();
        let _contract_id = env.register({contract_name}, ());
    }}"""
        )

    needs_address_gen = any("Address::generate" in block for block in test_fns)
    addr_import = "    use soroban_sdk::testutils::Address as _;\n" if needs_address_gen else ""

    tests_code = (
        "#[cfg(test)]\n"
        "mod test {\n"
        "    use super::*;\n"
        f"{addr_import}"
        "    use soroban_sdk::Env;\n\n"
        + "\n\n".join(test_fns)
        + "\n}\n"
    )

    return {
        "tests": tests_code,
        "contract": contract_name,
        "test_count": len(test_fns),
        "source": "deterministic-generator",
    }


async def generate_contract_tests(code: str) -> dict:
    """Generate Soroban unit tests via Groq when available, else deterministic scaffolding."""
    client = get_groq_client()
    if client is None:
        return generate_tests_deterministic(code)

    try:
        prompt = (
            "Write complete Soroban Rust unit tests inside `#[cfg(test)] mod test { ... }` using "
            "`soroban_sdk::Env`, `env.mock_all_auths()`, and `env.register(...)` for this contract:\n\n"
            f"```rust\n{code}\n```"
        )
        res = await client.chat.completions.create(
            model=DEFAULT_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.25,
            max_completion_tokens=2048,
        )
        return {
            "tests": res.choices[0].message.content,
            "source": "groq-llm",
        }
    except Exception:
        return generate_tests_deterministic(code)
