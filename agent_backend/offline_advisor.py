"""Rule-based offline Soroban advisor used when Groq LLM credentials are unavailable."""

import re


ERROR_HINTS = [
    (
        r"no_std|std\s+crate",
        "Soroban WASM targets require `#![no_std]`. Replace `std::` imports with `soroban_sdk` primitives (`Vec`, `Map`, `String`, `Symbol`).",
    ),
    (
        r"cannot find type|unresolved import",
        "Verify that types (`Env`, `Address`, `Symbol`, `Vec`, `Map`, `token`) are imported from `soroban_sdk`.",
    ),
    (
        r"borrow of moved value|use of moved value",
        "Pass references (`&env`, `&key`, `&address`) to Soroban storage methods or `.clone()` lightweight SDK handles.",
    ),
    (
        r"the trait bound .* is not satisfied|FromVal|IntoVal|TryFromVal",
        "Custom structs/enums stored or returned across contract boundaries must derive `#[contracttype]` along with `Clone`.",
    ),
    (
        r"mismatched types.*i128|u128|u32",
        "Soroban token amounts conventionally use `i128`, whereas counters and TTL ledgers use `u32`.",
    ),
]


def advise_offline(request_type: str, user_code: str = "", context: str = "") -> str:
    """Return structured, deterministic Soroban guidance without external API access."""
    query = (context or "").strip()
    code = (user_code or "").strip()

    if request_type == "debugging":
        matched = [hint for pattern, hint in ERROR_HINTS if re.search(pattern, query + "\n" + code, re.IGNORECASE)]
        if matched:
            bullets = "\n".join(f"- {m}" for m in matched)
            return f"Offline Soroban Diagnostic Tips:\n{bullets}"
        return (
            "Offline Soroban Diagnostic Checklist:\n"
            "- Confirm `#![no_std]` and `crate-type = [\"cdylib\"]` in `Cargo.toml`.\n"
            "- Ensure public contract structs/methods carry `#[contract]` and `#[contractimpl]`.\n"
            "- Run `cargo test` locally via NovaOrbit Terminal to isolate failing assertions."
        )

    if request_type == "optimization":
        suggestions = []
        if ".unwrap()" in code:
            suggestions.append("- Replace `.unwrap()` with `.unwrap_or(...)` or typed `#[contracterror]` variants.")
        if "extend_ttl" not in code and "storage()" in code:
            suggestions.append("- Add `.extend_ttl(threshold, extend_to)` after persistent/instance writes to prevent state archival.")
        if "Symbol::new" in code:
            suggestions.append("- Prefer `symbol_short!(\"KEY\")` for identifiers up to 9 characters to minimize WASM footprint.")
        if not suggestions:
            suggestions.append("- Keep `opt-level = \"z\"` and `lto = true` in `[profile.release]` for minimal Soroban WASM size.")
        return "Offline Soroban Optimization Suggestions:\n" + "\n".join(suggestions)

    if request_type == "generation":
        q_lower = query.lower()
        if "counter" in q_lower or "storage" in q_lower:
            return (
                "```rust\n"
                "#![no_std]\n"
                "use soroban_sdk::{contract, contractimpl, symbol_short, Env, Symbol};\n\n"
                "const KEY: Symbol = symbol_short!(\"COUNT\");\n\n"
                "#[contract]\n"
                "pub struct CounterContract;\n\n"
                "#[contractimpl]\n"
                "impl CounterContract {\n"
                "    pub fn increment(env: Env) -> u32 {\n"
                "        let next = env.storage().instance().get(&KEY).unwrap_or(0u32).saturating_add(1);\n"
                "        env.storage().instance().set(&KEY, &next);\n"
                "        env.storage().instance().extend_ttl(100, 100);\n"
                "        next\n"
                "    }\n"
                "}\n"
                "```"
            )
        return (
            "```rust\n"
            "#![no_std]\n"
            "use soroban_sdk::{contract, contractimpl, symbol_short, vec, Env, Symbol, Vec};\n\n"
            "#[contract]\n"
            "pub struct NovaContract;\n\n"
            "#[contractimpl]\n"
            "impl NovaContract {\n"
            "    pub fn hello(env: Env, to: Symbol) -> Vec<Symbol> {\n"
            "        vec![&env, symbol_short!(\"Hello\"), to]\n"
            "    }\n"
            "}\n"
            "```"
        )

    # copilot / assistance / explanation fallback
    return (
        f"NovaOrbit Offline Advisor (set `GROQ_API_KEY` in `agent_backend/.env` for live LLM completions):\n"
        f"- Request type: `{request_type}`\n"
        f"- Focus: {query or 'General Soroban contract guidance'}\n"
        "- Tip: Ensure `caller.require_auth()` protects state-changing entrypoints and `checked_add`/`checked_sub` guard arithmetic."
    )
