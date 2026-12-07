from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Literal, Optional
import uvicorn

from config import DEFAULT_MODEL, is_llm_configured
from utils import query_handler, functioniser, explain_code
from security_agent import audit_contract
from test_gen_agent import generate_contract_tests

app = FastAPI(title="NovaOrbit AI Agent API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AIRequest(BaseModel):
    request_type: Literal["copilot", "generation", "debugging", "assistance", "explanation", "optimization"]
    user_code: str = ""
    context: str = ""


class FunCode(BaseModel):
    code: str


class ExplainRequest(BaseModel):
    code: str
    query: Optional[str] = "Explain this Soroban code"


@app.get("/health")
async def health_check():
    return {
        "status": "ok",
        "service": "novaorbit-agent",
        "llm_configured": is_llm_configured(),
        "model": DEFAULT_MODEL,
        "mode": "llm" if is_llm_configured() else "deterministic-fallback",
    }


@app.post("/ai")
async def async_endpoint(request: AIRequest):
    return await query_handler(request.request_type, request.user_code, request.context)


@app.post("/functioniser")
async def async_functioniser(request: FunCode):
    return await functioniser(request.code)


@app.post("/explain")
async def async_explain(request: ExplainRequest):
    return await explain_code(request.code, request.query or "Explain this Soroban code")


@app.post("/audit")
async def async_audit(request: FunCode):
    return await audit_contract(request.code)


@app.post("/generate-tests")
async def async_generate_tests(request: FunCode):
    return await generate_contract_tests(request.code)


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
