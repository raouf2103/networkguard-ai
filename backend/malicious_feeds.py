MALICIOUS_IPS = set()
MALICIOUS_DOMAINS = set()


def is_ip_malicious(ip: str, feed_set: set | None = None) -> bool:
    if not ip:
        return False
    if feed_set is None:
        feed_set = MALICIOUS_IPS
    return ip in feed_set


def is_domain_malicious(domain: str, feed_set: set | None = None) -> bool:
    if not domain:
        return False
    if feed_set is None:
        feed_set = MALICIOUS_DOMAINS
    d = domain.lower().strip()
    if d in feed_set:
        return True
    for suffix in feed_set:
        if d.endswith("." + suffix):
            return True
    return False
