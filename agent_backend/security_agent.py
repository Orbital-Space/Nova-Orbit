"""Static and LLM-assisted Soroban smart contract security auditor."""

import json
import re
from config import DEFAULT_MODEL, get_groq_client


def static_security_audit(code: str) -> dict:
    """Scan Soroban Rust contract code for common security and reliability risks."""
    if not code or not isinstance(code, str):
        return {"findings": [], "summary": "No code provided for audit.", "score": 100}

    # Exclude #[cfg(test)] module from contract production checks
    prod_code = re.split(r"#\[cfg\(test\)\]", code, maxsplit=1)[0]
    lines = prod_code.splitlines()
    findings = []

    if "#![no_std]" not in prod_code:
        findings.append(
            {
                "severity": "medium",
                "rule": "missing-no-std",
                "line": 1,
                "message": "Contract is missing `#![no_std]`, which is required for Soroban WASM builds.",
                "recommendation": "Add `#![no_std]` at the top of `lib.rs`.",
            }
        )

    for idx, line in enumerate(lines, start=1):
        stripped = line.strip()
        if stripped.startswith("//"):
            continue
        if ".unwrap()" in stripped and "unwrap_or" not in stripped:
            findings.append(
                {
                    "severity": "medium",
                    "rule": "unchecked-unwrap",
                    "line": idx,
                    "message": "Direct `.unwrap()` call may trap the contract on unexpected None/Err values.",
                    "recommendation": "Use `.unwrap_or(...)`, `ok_or(...)`, or Soroban `#[contracterror]`.",
                }
            )
        if re.search(r"\b(amount|balance)\s*[+-]\s*", stripped) and "checked_" not in stripped and "saturating_" not in stripped:
            findings.append(
                {
                    "severity": "high",
                    "rule": "unchecked-arithmetic",
                    "line": idx,
                    "message": "Unchecked arithmetic on token/balance variable detected.",
                    "recommendation": "Use `.checked_add(...)` / `.checked_sub(...)` to guard overflow or underflow.",
                }
            )

    if "Address" in prod_code and "require_auth" not in prod_code and "pub fn " in prod_code:
        findings.append(
            {
                "severity": "high",
                "rule": "missing-require-auth",
                "line": 1,
                "message": "Contract accepts `Address` parameters without calling `.require_auth()`.",
                "recommendation": "Verify caller authorization via `caller.require_auth()` on privileged state transitions.",
            }
        )

    has_storage_write = bool(re.search(r"env\.storage\(\)\.(persistent|instance)\(\)\.set", prod_code))
    if has_storage_write and "extend_ttl" not in prod_code:
        findings.append(
            {
                "severity": "low",
                "rule": "missing-extend-ttl",
                "line": 1,
                "message": "Persistent/instance storage writes detected without explicit `.extend_ttl(...)`.",
                "recommendation": "Call `.extend_ttl(threshold, extend_to)` to prevent ledger entry archival.",
            }
        )

    penalty = sum({"high": 25, "medium": 12, "low": 5}.get(f["severity"], 5) for f in findings)
    score = max(0, 100 - penalty)
    summary = (
        "No static Soroban security issues detected."
        if not findings
        else f"Identified {len(findings)} potential issue(s) across static Soroban checks."
    )

    return {
        "findings": findings,
        "summary": summary,
        "score": score,
        "source": "static-analyzer",
    }


async def audit_contract(code: str) -> dict:
    """Run static checks and enrich with Groq security recommendations when configured."""
    base_result = static_security_audit(code)
    client = get_groq_client()
    if client is None:
        return base_result

    try:
        prompt = (
            "You are a Soroban smart contract security auditor. Return JSON with key `findings` "
            "(list of {severity, rule, line, message, recommendation}) and `summary`.\n\n"
            f"```rust\n{code}\n```"
        )
        res = await client.chat.completions.create(
            model=DEFAULT_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.1,
            response_format={"type": "json_object"},
            max_completion_tokens=1500,
        )
        llm_data = json.loads(res.choices[0].message.content)
        combined = base_result["findings"] + list(llm_data.get("findings", []))
        return {
            "findings": combined,
            "summary": llm_data.get("summary") or base_result["summary"],
            "score": base_result["score"],
            "source": "hybrid-llm-static",
        }
    except Exception:
        return base_result
