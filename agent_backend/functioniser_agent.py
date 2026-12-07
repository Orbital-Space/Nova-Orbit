import json
import re
from config import FUNCTIONISER_MODEL, get_groq_client


def _split_top_level_params(raw: str):
    parts = []
    current = []
    angle_depth = 0
    paren_depth = 0
    bracket_depth = 0

    for ch in raw:
        if ch == "<":
            angle_depth += 1
        elif ch == ">":
            angle_depth = max(0, angle_depth - 1)
        elif ch == "(":
            paren_depth += 1
        elif ch == ")":
            paren_depth = max(0, paren_depth - 1)
        elif ch == "[":
            bracket_depth += 1
        elif ch == "]":
            bracket_depth = max(0, bracket_depth - 1)

        if ch == "," and angle_depth == 0 and paren_depth == 0 and bracket_depth == 0:
            item = "".join(current).strip()
            if item:
                parts.append(item)
            current = []
        else:
            current.append(ch)

    tail = "".join(current).strip()
    if tail:
        parts.append(tail)
    return parts


def _extract_contract_impl_blocks(code: str):
    blocks = []
    pattern = re.compile(r"#\[contractimpl\]\s*impl(?:\s*<[^>]+>)?\s+[A-Za-z0-9_]+\s*\{")
    for match in pattern.finditer(code):
        brace_start = code.find("{", match.start())
        if brace_start == -1:
            continue
        depth = 1
        idx = brace_start + 1
        while idx < len(code) and depth > 0:
            if code[idx] == "{":
                depth += 1
            elif code[idx] == "}":
                depth -= 1
            idx += 1
        blocks.append(code[brace_start + 1 : idx - 1])
    return blocks or [code]


def parse_contract_abi_deterministic(contract_code: str) -> dict:
    """Deterministically parse #[contractimpl] public methods when LLM is unavailable."""
    if not contract_code or not isinstance(contract_code, str):
        return {"functions": [], "source": "deterministic-fallback"}

    cleaned = re.sub(r"//[^\n]*", "", contract_code)
    fn_pattern = re.compile(
        r"pub\s+fn\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([\s\S]*?)\)\s*(?:->\s*([^\s{]+(?:\s*<[^>]+>)?))?\s*\{"
    )

    functions = []
    for block in _extract_contract_impl_blocks(cleaned):
        for fn_match in fn_pattern.finditer(block):
            fn_name = fn_match.group(1)
            raw_params = fn_match.group(2)
            raw_return = (fn_match.group(3) or "void").strip()

            parameters = []
            for seg in _split_top_level_params(raw_params):
                if ":" not in seg:
                    continue
                p_name, p_type = seg.split(":", 1)
                clean_name = re.sub(r"^mut\s+", "", p_name.strip())
                clean_type = re.sub(r"\s+", " ", p_type.strip())
                if clean_name == "env" or clean_type in ("Env", "&Env"):
                    continue
                parameters.append({"name": clean_name, "type": clean_type})

            functions.append(
                {
                    "name": fn_name,
                    "parameters": parameters,
                    "returns": "void" if raw_return == "()" else raw_return,
                }
            )

    return {"functions": functions, "source": "deterministic-fallback"}

async def generate_prompt(contract_code: str) -> str:
    """
    Generates a comprehensive prompt for the Groq model with:
    - Example contracts and expected outputs
    - Function metadata format specification
    - Detailed instructions
    """
    # Example 1: Atomic Swap Contract
    sample_contract_1 = """
    #![no_std]
    use soroban_sdk::{contract, contractimpl, Env, Address, token};

    #[contract]
    pub struct AtomicSwapContract;

    #[contractimpl]
    impl AtomicSwapContract {
        pub fn swap(
            env: Env,
            a: Address,
            b: Address,
            token_a: Address,
            token_b: Address,
            amount_a: i128,
            min_b_for_a: i128,
            amount_b: i128,
            min_a_for_b: i128,
        ) {
            // Verification and authorization logic...
            // Token transfer logic...
        }
    }
    """

    sample_output_1 = {
        "functions": [
            {
                "name": "swap",
                "parameters": [
                    {"name": "env", "type": "Env"},
                    {"name": "a", "type": "Address"},
                    {"name": "b", "type": "Address"},
                    {"name": "token_a", "type": "Address"},
                    {"name": "token_b", "type": "Address"},
                    {"name": "amount_a", "type": "i128"},
                    {"name": "min_b_for_a", "type": "i128"},
                    {"name": "amount_b", "type": "i128"},
                    {"name": "min_a_for_b", "type": "i128"}
                ],
                "returns": "void"
            }
        ]
    }

    # Example 2: Increment Contract
    sample_contract_2 = """
    #![no_std]
    use soroban_sdk::{contract, contractimpl, log, symbol_short, Env, Symbol};
    const COUNTER: Symbol = symbol_short!("COUNTER");
    #[contract]
    pub struct IncrementContract;
    #[contractimpl]
    impl IncrementContract {
        /// Increment increments an internal counter, and returns the value.
        pub fn increment(env: Env) -> u32 {
            let mut count: u32 = env.storage().instance().get(&COUNTER).unwrap_or(0);
            log!(&env, "count: {}", count);
            count += 1;
            env.storage().instance().set(&COUNTER, &count);
            env.storage().instance().extend_ttl(50, 100);
            count
        }
    }
    mod test;
    """

    sample_output_2 = {
        "functions": [
            {
                "name": "increment",
                "parameters": [],
                "returns": "u32"
            }
        ]
    }

    prompt = f"""
    You are an expert Rust/Soroban smart contract developer. Your task is to:
    1. Analyze provided contract code
    2. Extract all public contract functions
    3. Return their metadata in the exact JSON format as shown below

    Rules:
    - Only include functions marked with `#[contractimpl]`
    - Only include public (pub) functions
    - Skip internal/private functions
    - For parameters, use their exact Rust types
    - For return types, use "void" if returning ()
    - Maintain the exact output structure
    - Always include the 'env' parameter if it exists

    Example 1:
    Contract:
    ```rust
    {sample_contract_1}
    ```

    Correct output:
    {json.dumps(sample_output_1, indent=2)}

    Example 2:
    Contract:
    ```rust
    {sample_contract_2}
    ```

    Correct output:
    {json.dumps(sample_output_2, indent=2)}

    Contract code to analyze:
    ```rust
    {contract_code}
    ```

    Provide your response in the specified JSON format, containing only the functions array.
    """

    return prompt

async def analyze_contract(contract_code: str) -> dict:
    """
    Analyze contract code using Groq when configured, falling back to
    deterministic Rust AST/regex extraction when unavailable.
    """
    client = get_groq_client()
    if client is None:
        return parse_contract_abi_deterministic(contract_code)

    prompt = await generate_prompt(contract_code)

    try:
        response = await client.chat.completions.create(
            model=FUNCTIONISER_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.05,
            response_format={"type": "json_object"},
            max_tokens=2048,
        )

        result = json.loads(response.choices[0].message.content)
        if not isinstance(result, dict) or "functions" not in result:
            raise ValueError("Invalid response format")

        for function in result["functions"]:
            function["parameters"] = [
                param for param in function.get("parameters", [])
                if param.get("name") != "env"
            ]
        result["source"] = "groq-llm"
        return result

    except Exception:
        return parse_contract_abi_deterministic(contract_code)

async def functionizer_agent(contract_code):
    """
    Main agent function that analyzes a Rust/Soroban contract and 
    returns structured function metadata.
    
    Args:
        contract_code (str): The Rust contract code to analyze
        
    Returns:
        dict: Dictionary containing functions metadata
    """
    analysis = await analyze_contract(contract_code)
    print(json.dumps(analysis, indent=2))
    return analysis

# Sample contracts for testing
atomic_swap_contract = """
#![no_std]
use soroban_sdk::{contract, contractimpl, Env, Address, token};

#[contract]
pub struct AtomicSwapContract;

#[contractimpl]
impl AtomicSwapContract {
    pub fn swap(
        env: Env,
        a: Address,
        b: Address,
        token_a: Address,
        token_b: Address,
        amount_a: i128,
        min_b_for_a: i128,
        amount_b: i128,
        min_a_for_b: i128,
    ) {
        // Verification and authorization logic...
        // Token transfer logic...
    }
}
"""

increment_contract = """
#![no_std]
use soroban_sdk::{contract, contractimpl, log, symbol_short, Env, Symbol};
const COUNTER: Symbol = symbol_short!("COUNTER");
#[contract]
pub struct IncrementContract;
#[contractimpl]
impl IncrementContract {
    /// Increment increments an internal counter, and returns the value.
    pub fn increment(env: Env) -> u32 {
        let mut count: u32 = env.storage().instance().get(&COUNTER).unwrap_or(0);
        log!(&env, "count: {}", count);
        count += 1;
        env.storage().instance().set(&COUNTER, &count);
        env.storage().instance().extend_ttl(50, 100);
        count
    }
}
mod test;
"""

# For testing/debugging purposes
async def run_test():
    print("=== Testing with atomic swap contract ===")
    await functionizer_agent(atomic_swap_contract)
    
    print("\n=== Testing with increment contract ===")
    await functionizer_agent(increment_contract)
    
    # Add any other contract examples you want to test
    # print("\n=== Testing with custom contract ===")
    # await functionizer_agent(custom_contract)

async def functoniser_agent(contract_code):

    analysis = await analyze_contract(contract_code)
    print(json.dumps(analysis, indent=2))

    return analysis