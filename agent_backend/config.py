"""Configuration and lazy Groq client factory for NovaOrbit AI agents."""

import os

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

try:
    from groq import AsyncGroq
except ImportError:
    AsyncGroq = None

DEFAULT_MODEL = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")
FUNCTIONISER_MODEL = os.environ.get("GROQ_FUNCTIONISER_MODEL", DEFAULT_MODEL)


def get_api_key() -> str:
    return os.environ.get("GROQ_API_KEY", "").strip()


def is_llm_configured() -> bool:
    return bool(get_api_key()) and AsyncGroq is not None


def get_groq_client():
    """Return an initialized AsyncGroq client, or None if unavailable/unconfigured."""
    api_key = get_api_key()
    if not api_key or AsyncGroq is None:
        return None
    return AsyncGroq(api_key=api_key)
