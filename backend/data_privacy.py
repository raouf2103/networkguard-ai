import ipaddress
import re


MAC_RE = re.compile(r"(?i)\b([0-9a-f]{2}:){5}[0-9a-f]{2}\b")


def mask_ip(value: str, role: str) -> str:
    if role != "viewer" or not value:
        return value
    try:
        ip = ipaddress.ip_address(value)
        if ip.is_private or ip.is_loopback or ip.is_link_local:
            return value
        if ip.version == 4:
            parts = value.split(".")
            return f"{parts[0]}.{parts[1]}.x.x"
        exploded = ip.exploded.split(":")
        return ":".join(exploded[:3] + ["xxxx"] * 5)
    except ValueError:
        return value


def mask_mac(value: str, role: str) -> str:
    if role != "viewer" or not value:
        return value
    return MAC_RE.sub(lambda m: m.group(0)[:8] + ":xx:xx:xx", value)


def mask_sensitive_text(value: str, role: str) -> str:
    if role != "viewer" or not value:
        return value
    return mask_mac(value, role)
