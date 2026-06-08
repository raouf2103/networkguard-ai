import html
import re


SCRIPT_TAG_RE = re.compile(r"<\s*/?\s*script\b[^>]*>", re.IGNORECASE)
EVENT_HANDLER_RE = re.compile(r"\son\w+\s*=\s*(['\"]).*?\1", re.IGNORECASE)
JS_URL_RE = re.compile(r"javascript\s*:", re.IGNORECASE)


def sanitize_text(value):
    if value is None:
        return value
    if not isinstance(value, str):
        return value
    cleaned = SCRIPT_TAG_RE.sub("", value)
    cleaned = EVENT_HANDLER_RE.sub("", cleaned)
    cleaned = JS_URL_RE.sub("", cleaned)
    return html.escape(cleaned.strip(), quote=True)


def sanitize_payload(data: dict, fields: set[str]) -> dict:
    return {
        key: sanitize_text(value) if key in fields else value
        for key, value in data.items()
    }
