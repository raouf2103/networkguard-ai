import os
import ssl

import uvicorn
from dotenv import load_dotenv

load_dotenv()


def required_env(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"{name} is required for mTLS startup")
    return value


if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host=os.getenv("NETWORKGUARD_HOST", "0.0.0.0"),
        port=int(os.getenv("NETWORKGUARD_PORT", "8443")),
        ssl_certfile=required_env("NETWORKGUARD_TLS_CERT_FILE"),
        ssl_keyfile=required_env("NETWORKGUARD_TLS_KEY_FILE"),
        ssl_ca_certs=required_env("NETWORKGUARD_AGENT_CA_FILE"),
        ssl_cert_reqs=ssl.CERT_REQUIRED,
    )
