import smtplib
import os
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
from typing import Optional

# ══════════════════════════════════════════════
# CONFIGURATION
# ══════════════════════════════════════════════
SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "networkguard.alert@gmail.com")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_FROM = os.getenv("SMTP_FROM", "NetworkGuard AI <networkguard.alert@gmail.com>")
ALERT_EMAIL_ENABLED = os.getenv("ALERT_EMAIL_ENABLED", "true").lower() == "true"


def send_email(to: str, subject: str, html_body: str) -> bool:
    """Envoie un email HTML."""
    if not ALERT_EMAIL_ENABLED:
        print(f"[EMAIL] Desactive — sujet: {subject}")
        return False
    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = SMTP_FROM
        msg["To"] = to
        msg.attach(MIMEText(html_body, "html", "utf-8"))

        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.ehlo()
            server.starttls()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.sendmail(SMTP_USER, to, msg.as_string())

        print(f"[EMAIL] Envoye a {to} — {subject}")
        return True
    except Exception as e:
        print(f"[EMAIL] Erreur: {e}")
        return False


# ══════════════════════════════════════════════
# TEMPLATES HTML
# ══════════════════════════════════════════════

def _base_template(content: str, color: str = "#00ff88") -> str:
    return f"""
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background:#030712;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#030712;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#0d1117;border:1px solid #21262d;border-radius:16px;overflow:hidden;">

        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#0d1117,#161b22);padding:28px 32px;border-bottom:1px solid {color}33;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td>
                  <div style="display:inline-block;background:{color}15;border:1px solid {color}40;border-radius:10px;padding:8px 12px;margin-bottom:12px;">
                    <span style="color:{color};font-size:13px;font-weight:700;letter-spacing:1px;">NETWORKGUARD AI</span>
                  </div>
                  <div style="color:#e6edf3;font-size:22px;font-weight:700;line-height:1.3;">Systeme de Surveillance Reseau</div>
                  <div style="color:#7d8590;font-size:13px;margin-top:4px;">Securite Intelligente pour PME Algeriennes</div>
                </td>
                <td align="right" style="vertical-align:top;">
                  <div style="width:50px;height:50px;background:{color}15;border:2px solid {color}40;border-radius:50%;text-align:center;line-height:50px;font-size:22px;">🛡️</div>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Content -->
        <tr>
          <td style="padding:32px;">
            {content}
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background:#161b22;border-top:1px solid #21262d;padding:20px 32px;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="color:#7d8590;font-size:11px;">
                  NetworkGuard AI v2.0 · Universite de Boumerdes · 2025-2026<br>
                  <span style="color:#444;">Cet email a ete envoye automatiquement — Ne pas repondre</span>
                </td>
                <td align="right" style="color:{color};font-size:11px;font-weight:700;">
                  networkguard.dz
                </td>
              </tr>
            </table>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>
"""


def _threat_badge(level: str) -> str:
    colors = {
        "critical": ("#ef4444", "🔴", "CRITIQUE"),
        "warning": ("#f59e0b", "🟡", "AVERTISSEMENT"),
        "safe": ("#00ff88", "🟢", "SECURISE"),
    }
    color, emoji, label = colors.get(level, ("#7d8590", "⚪", level.upper()))
    return f"""<span style="background:{color}15;border:1px solid {color}40;border-radius:20px;padding:4px 12px;color:{color};font-size:11px;font-weight:700;">{emoji} {label}</span>"""


# ══════════════════════════════════════════════
# ALERT EMAILS
# ══════════════════════════════════════════════

def send_critical_alert(
    to: str,
    company_name: str,
    threat_type: str,
    threat_level: str,
    ip: str,
    port: int,
    anomaly_score: float,
    packets: float,
    connections: float,
    recommendation: str
) -> bool:
    """Alerte immediate pour menace critique ou warning."""

    is_critical = threat_level == "critical"
    color = "#ef4444" if is_critical else "#f59e0b"
    emoji = "🚨" if is_critical else "⚠️"
    title = "ALERTE CRITIQUE DETECTEE" if is_critical else "AVERTISSEMENT RESEAU"
    now = datetime.now().strftime("%d/%m/%Y a %H:%M:%S")

    content = f"""
    <!-- Alert Banner -->
    <div style="background:{color}10;border:1px solid {color}40;border-radius:12px;padding:20px;margin-bottom:24px;text-align:center;">
      <div style="font-size:36px;margin-bottom:8px;">{emoji}</div>
      <div style="color:{color};font-size:20px;font-weight:800;letter-spacing:1px;">{title}</div>
      <div style="color:#7d8590;font-size:13px;margin-top:6px;">{now}</div>
    </div>

    <!-- Company -->
    <div style="color:#7d8590;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">Entreprise</div>
    <div style="color:#e6edf3;font-size:18px;font-weight:700;margin-bottom:24px;">{company_name}</div>

    <!-- Threat Details -->
    <div style="color:#7d8590;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:12px;">Details de la Menace</div>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #21262d;">
          <span style="color:#7d8590;font-size:13px;">Type de menace</span>
        </td>
        <td align="right" style="padding:10px 0;border-bottom:1px solid #21262d;">
          <span style="color:#e6edf3;font-size:13px;font-weight:700;">{threat_type}</span>
        </td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #21262d;">
          <span style="color:#7d8590;font-size:13px;">Niveau</span>
        </td>
        <td align="right" style="padding:10px 0;border-bottom:1px solid #21262d;">
          {_threat_badge(threat_level)}
        </td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #21262d;">
          <span style="color:#7d8590;font-size:13px;">Adresse IP source</span>
        </td>
        <td align="right" style="padding:10px 0;border-bottom:1px solid #21262d;">
          <span style="color:#0ea5e9;font-size:13px;font-weight:700;font-family:monospace;">{ip}</span>
        </td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #21262d;">
          <span style="color:#7d8590;font-size:13px;">Port cible</span>
        </td>
        <td align="right" style="padding:10px 0;border-bottom:1px solid #21262d;">
          <span style="color:#e6edf3;font-size:13px;font-family:monospace;">{port}</span>
        </td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #21262d;">
          <span style="color:#7d8590;font-size:13px;">Paquets/seconde</span>
        </td>
        <td align="right" style="padding:10px 0;border-bottom:1px solid #21262d;">
          <span style="color:#e6edf3;font-size:13px;font-family:monospace;">{round(packets, 1)}</span>
        </td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #21262d;">
          <span style="color:#7d8590;font-size:13px;">Connexions actives</span>
        </td>
        <td align="right" style="padding:10px 0;border-bottom:1px solid #21262d;">
          <span style="color:#e6edf3;font-size:13px;font-family:monospace;">{round(connections, 0):.0f}</span>
        </td>
      </tr>
      <tr>
        <td style="padding:10px 0;">
          <span style="color:#7d8590;font-size:13px;">Score IA</span>
        </td>
        <td align="right" style="padding:10px 0;">
          <span style="color:{color};font-size:13px;font-family:monospace;font-weight:700;">{round(anomaly_score, 4)}</span>
        </td>
      </tr>
    </table>

    <!-- Recommendation -->
    <div style="background:#161b22;border:1px solid {color}30;border-left:4px solid {color};border-radius:8px;padding:16px;margin-bottom:24px;">
      <div style="color:{color};font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">Action Recommandee</div>
      <div style="color:#e6edf3;font-size:14px;">{recommendation}</div>
    </div>

    <!-- CTA -->
    <div style="text-align:center;">
      <a href="http://localhost:3000" style="display:inline-block;background:linear-gradient(135deg,#00ff88,#00cc6a);color:#030712;font-size:14px;font-weight:700;padding:14px 32px;border-radius:10px;text-decoration:none;">
        Voir le Dashboard
      </a>
    </div>
    """

    subject = f"{'[CRITIQUE]' if is_critical else '[WARNING]'} NetworkGuard AI — {threat_type} detecte | {company_name}"
    return send_email(to, subject, _base_template(content, color))


def send_daily_summary(
    to: str,
    company_name: str,
    total_threats: int,
    critical_count: int,
    warning_count: int,
    safe_count: int,
    security_score: float,
    top_threats: list
) -> bool:
    """Resume quotidien des menaces."""

    now = datetime.now().strftime("%d/%m/%Y")
    score_color = "#00ff88" if security_score >= 80 else "#f59e0b" if security_score >= 60 else "#ef4444"

    threats_rows = ""
    for t in top_threats[:5]:
        color = "#ef4444" if t.get("threat_level") == "critical" else "#f59e0b"
        threats_rows += f"""
        <tr>
          <td style="padding:10px 0;border-bottom:1px solid #21262d;">
            <span style="color:#0ea5e9;font-family:monospace;font-size:12px;">{t.get('ip', 'N/A')}</span>
          </td>
          <td style="padding:10px 0;border-bottom:1px solid #21262d;">
            <span style="color:#e6edf3;font-size:12px;">{t.get('threat_type', 'N/A')}</span>
          </td>
          <td align="right" style="padding:10px 0;border-bottom:1px solid #21262d;">
            {_threat_badge(t.get('threat_level', 'safe'))}
          </td>
        </tr>
        """

    content = f"""
    <div style="color:#e6edf3;font-size:20px;font-weight:700;margin-bottom:4px;">Resume Quotidien</div>
    <div style="color:#7d8590;font-size:13px;margin-bottom:28px;">{company_name} · {now}</div>

    <!-- Stats Grid -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
      <tr>
        <td width="25%" style="padding:0 6px 0 0;">
          <div style="background:#161b22;border:1px solid #21262d;border-radius:10px;padding:16px;text-align:center;">
            <div style="color:#0ea5e9;font-size:28px;font-weight:800;">{total_threats}</div>
            <div style="color:#7d8590;font-size:11px;margin-top:4px;">Total</div>
          </div>
        </td>
        <td width="25%" style="padding:0 6px;">
          <div style="background:#161b22;border:1px solid rgba(239,68,68,0.3);border-radius:10px;padding:16px;text-align:center;">
            <div style="color:#ef4444;font-size:28px;font-weight:800;">{critical_count}</div>
            <div style="color:#7d8590;font-size:11px;margin-top:4px;">Critiques</div>
          </div>
        </td>
        <td width="25%" style="padding:0 6px;">
          <div style="background:#161b22;border:1px solid rgba(245,158,11,0.3);border-radius:10px;padding:16px;text-align:center;">
            <div style="color:#f59e0b;font-size:28px;font-weight:800;">{warning_count}</div>
            <div style="color:#7d8590;font-size:11px;margin-top:4px;">Warnings</div>
          </div>
        </td>
        <td width="25%" style="padding:0 0 0 6px;">
          <div style="background:#161b22;border:1px solid {score_color}40;border-radius:10px;padding:16px;text-align:center;">
            <div style="color:{score_color};font-size:28px;font-weight:800;">{round(security_score)}%</div>
            <div style="color:#7d8590;font-size:11px;margin-top:4px;">Score</div>
          </div>
        </td>
      </tr>
    </table>

    <!-- Top Threats -->
    {"" if not top_threats else f'''
    <div style="color:#7d8590;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:12px;">Dernieres Menaces</div>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
      <tr>
        <td style="color:#7d8590;font-size:11px;font-weight:700;padding-bottom:8px;">IP</td>
        <td style="color:#7d8590;font-size:11px;font-weight:700;padding-bottom:8px;">TYPE</td>
        <td align="right" style="color:#7d8590;font-size:11px;font-weight:700;padding-bottom:8px;">NIVEAU</td>
      </tr>
      {threats_rows}
    </table>
    '''}

    <div style="text-align:center;">
      <a href="http://localhost:3000" style="display:inline-block;background:linear-gradient(135deg,#00ff88,#00cc6a);color:#030712;font-size:14px;font-weight:700;padding:14px 32px;border-radius:10px;text-decoration:none;">
        Voir le Rapport Complet
      </a>
    </div>
    """

    subject = f"[NetworkGuard AI] Resume du {now} — {company_name} | Score: {round(security_score)}%"
    return send_email(to, subject, _base_template(content))


def send_subscription_expiry_warning(
    to: str,
    company_name: str,
    days_left: int,
    plan: str
) -> bool:
    """Avertissement expiration abonnement."""

    color = "#ef4444" if days_left <= 3 else "#f59e0b"
    now = datetime.now().strftime("%d/%m/%Y")

    content = f"""
    <div style="background:{color}10;border:1px solid {color}40;border-radius:12px;padding:24px;text-align:center;margin-bottom:28px;">
      <div style="font-size:40px;margin-bottom:12px;">⏰</div>
      <div style="color:{color};font-size:20px;font-weight:800;">Abonnement Expire Dans {days_left} Jour{'s' if days_left > 1 else ''}</div>
      <div style="color:#7d8590;font-size:13px;margin-top:8px;">{company_name} · Plan {plan.upper()} · {now}</div>
    </div>

    <div style="color:#e6edf3;font-size:15px;line-height:1.7;margin-bottom:24px;">
      Votre abonnement NetworkGuard AI expire dans <strong style="color:{color};">{days_left} jour{'s' if days_left > 1 else ''}</strong>.
      Pour continuer a beneficier de la surveillance reseau et de la protection IA, veuillez renouveler votre abonnement.
    </div>

    <div style="background:#161b22;border:1px solid #21262d;border-radius:10px;padding:16px;margin-bottom:24px;">
      <div style="color:#7d8590;font-size:12px;margin-bottom:4px;">Plan actuel</div>
      <div style="color:#e6edf3;font-size:16px;font-weight:700;">{plan.upper()}</div>
    </div>

    <div style="text-align:center;">
      <a href="mailto:admin@networkguard.dz" style="display:inline-block;background:linear-gradient(135deg,#00ff88,#00cc6a);color:#030712;font-size:14px;font-weight:700;padding:14px 32px;border-radius:10px;text-decoration:none;">
        Contacter NetworkGuard AI
      </a>
    </div>
    """

    subject = f"[NetworkGuard AI] Votre abonnement expire dans {days_left} jour{'s' if days_left > 1 else ''} — {company_name}"
    return send_email(to, subject, _base_template(content, color))


def send_welcome_email(
    to: str,
    company_name: str,
    admin_name: str,
    email: str,
    password: str,
    plan: str
) -> bool:
    """Email de bienvenue pour nouvelle entreprise."""

    content = f"""
    <div style="text-align:center;margin-bottom:32px;">
      <div style="font-size:48px;margin-bottom:16px;">🎉</div>
      <div style="color:#e6edf3;font-size:24px;font-weight:800;">Bienvenue sur NetworkGuard AI!</div>
      <div style="color:#7d8590;font-size:14px;margin-top:8px;">Votre reseau est maintenant protege par l Intelligence Artificielle</div>
    </div>

    <div style="background:#161b22;border:1px solid #21262d;border-radius:12px;padding:20px;margin-bottom:24px;">
      <div style="color:#7d8590;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:16px;">Vos Identifiants de Connexion</div>
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #21262d;">
            <span style="color:#7d8590;font-size:13px;">Entreprise</span>
          </td>
          <td align="right" style="padding:8px 0;border-bottom:1px solid #21262d;">
            <span style="color:#e6edf3;font-size:13px;font-weight:700;">{company_name}</span>
          </td>
        </tr>
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #21262d;">
            <span style="color:#7d8590;font-size:13px;">Administrateur</span>
          </td>
          <td align="right" style="padding:8px 0;border-bottom:1px solid #21262d;">
            <span style="color:#e6edf3;font-size:13px;">{admin_name}</span>
          </td>
        </tr>
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #21262d;">
            <span style="color:#7d8590;font-size:13px;">Email</span>
          </td>
          <td align="right" style="padding:8px 0;border-bottom:1px solid #21262d;">
            <span style="color:#0ea5e9;font-size:13px;">{email}</span>
          </td>
        </tr>
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #21262d;">
            <span style="color:#7d8590;font-size:13px;">Mot de passe</span>
          </td>
          <td align="right" style="padding:8px 0;border-bottom:1px solid #21262d;">
            <span style="color:#00ff88;font-size:13px;font-family:monospace;font-weight:700;">Contactez votre administrateur IT</span>
          </td>
        </tr>
        <tr>
          <td style="padding:8px 0;">
            <span style="color:#7d8590;font-size:13px;">Plan</span>
          </td>
          <td align="right" style="padding:8px 0;">
            <span style="background:rgba(168,85,247,0.15);color:#a855f7;border:1px solid rgba(168,85,247,0.3);border-radius:20px;padding:2px 10px;font-size:11px;font-weight:700;">{plan.upper()}</span>
          </td>
        </tr>
      </table>
    </div>

    <div style="background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.2);border-radius:8px;padding:12px 16px;margin-bottom:24px;">
      <span style="color:#f59e0b;font-size:13px;">⚠️ Changez votre mot de passe apres la premiere connexion</span>
    </div>

    <div style="text-align:center;">
      <a href="http://localhost:3000" style="display:inline-block;background:linear-gradient(135deg,#00ff88,#00cc6a);color:#030712;font-size:14px;font-weight:700;padding:14px 32px;border-radius:10px;text-decoration:none;">
        Acceder au Dashboard
      </a>
    </div>
    """

    subject = f"Bienvenue sur NetworkGuard AI — {company_name}"
    return send_email(to, subject, _base_template(content))


# ══════════════════════════════════════════════
# TEST
# ══════════════════════════════════════════════
if __name__ == "__main__":
    print("Test d'envoi d'email NetworkGuard AI...")

    result = send_critical_alert(
        to="networkguard.alert@gmail.com",
        company_name="PME Alger Test",
        threat_type="DDoS Attack",
        threat_level="critical",
        ip="192.168.1.45",
        port=80,
        anomaly_score=-0.4231,
        packets=6500.0,
        connections=250.0,
        recommendation="Bloquer l'IP source immediatement et contacter votre FAI"
    )

    if result:
        print("Email envoye avec succes!")
    else:
        print("Echec de l'envoi — verifiez les parametres SMTP")
