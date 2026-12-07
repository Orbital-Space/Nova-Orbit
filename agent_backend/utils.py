import re
from config import DEFAULT_MODEL, get_groq_client
from functioniser_agent import functoniser_agent, parse_contract_abi_deterministic
from validate_request import determine_agent
from hello_world_agent import hello_world_agent
from storage_agent import storage_agent
from cross_contract_agent import cross_contract_agent
from atomic_swap_agent import atomic_swap_agent
from offline_advisor import advise_offline


def _build_copilot_query(user_code: str, context: str) -> str:
    matches = list(re.finditer(r"######", user_code))
    if len(matches) == 2:
        start = matches[0].end()
        end = matches[1].start()
        copilot_message = f"\nCopilot Code Requested\nUser Request: {context}\n"
        return "Copilot Code Requested \n" + user_code[:start] + copilot_message + user_code[end:]
    cleaned = user_code.replace("######", "").strip()
    return f"Copilot Code Requested\nUser Request: {context}\n\nCode Context:\n{cleaned}"


async def query_handler(request_type: str, user_code: str, context: str):
    augmented_context = (
        f"{context}\n\nThe output should be compatible with Soroban SDK and Rust.\n"
        "If required, use only the Soroban SDK and ensure the contract is memory-efficient.\n"
    )

    if request_type == "copilot":
        final_query = _build_copilot_query(user_code, augmented_context)
    elif request_type == "debugging":
        final_query = (
            "Received Compilation or Runtime Error as follows, please fix the code:\n"
            f"{augmented_context}\n\nHere's my code with the error:\n{user_code}"
        )
    elif request_type == "explanation":
        explained = await explain_code(user_code, context or "Explain this Soroban code")
        return {"agent_response": explained["explanation"], "source": explained.get("source", "analyzer")}
    elif request_type == "optimization":
        final_query = (
            "Suggest concrete Soroban gas, storage TTL, and WASM size optimizations for the code below.\n"
            f"Focus: {context}\n\n```rust\n{user_code}\n```"
        )
    else:
        final_query = (
            f"{augmented_context}\nReference Soroban contract code:\n\n{user_code}"
        )

    client = get_groq_client()
    if client is None:
        return {
            "agent_response": advise_offline(request_type, user_code, context),
            "source": "offline-advisor",
        }

    try:
        determined_data = await determine_agent(final_query)
        determined_agent = getattr(determined_data, "expected_field", "general")
        response = None

        if determined_agent == "general":
            response = await hello_world_agent(final_query)
        elif determined_agent == "storage":
            response = await storage_agent(final_query)
        elif determined_agent == "cross_contract":
            response = await cross_contract_agent(final_query)
        elif determined_agent == "atomic_swap":
            response = await atomic_swap_agent(final_query)

        if response:
            return {"agent_response": response, "source": f"groq-{determined_agent}"}
    except Exception:
        pass

    return {
        "agent_response": advise_offline(request_type, user_code, context),
        "source": "offline-advisor",
    }


async def functioniser(contract_code):
    return await functoniser_agent(contract_code)


async def explain_code(code: str, query: str = "Explain this Soroban code"):
    client = get_groq_client()
    if client is not None:
        try:
            prompt = (
                "Explain the following Soroban / Rust smart contract code clearly and concisely.\n"
                f"Question: {query}\n\n```rust\n{code}\n```"
            )
            res = await client.chat.completions.create(
                model=DEFAULT_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.3,
                max_completion_tokens=1024,
            )
            return {"explanation": res.choices[0].message.content, "source": "groq-llm"}
        except Exception:
            pass

    parsed = parse_contract_abi_deterministic(code)
    fn_lines = [
        f"- `{f['name']}({', '.join(p['name'] + ': ' + p['type'] for p in f['parameters'])}) -> {f['returns']}`"
        for f in parsed["functions"]
    ]
    uses_storage = "env.storage()" in code
    uses_auth = ".require_auth()" in code
    summary_parts = [
        f"Detected **{len(parsed['functions'])}** public contract entrypoint(s):",
        "\n".join(fn_lines) if fn_lines else "- No public `#[contractimpl]` methods detected in selection.",
        f"- Storage usage: {'Yes (`env.storage()`)' if uses_storage else 'None detected'}",
        f"- Authorization checks: {'Present (`require_auth()`)' if uses_auth else 'None detected'}",
    ]
    return {"explanation": "\n".join(summary_parts), "source": "deterministic-analyzer"}
