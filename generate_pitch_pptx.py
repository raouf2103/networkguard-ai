import os
import sys
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.enum.text import PP_ALIGN
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml import parse_xml

# -------------------------------------------------------------
# Configuration & Colors
# -------------------------------------------------------------
W_INCHES = 13.333
H_INCHES = 7.5

C_BG = RGBColor(3, 7, 18)           # #030712 - Darkest navy/black
C_CARD = RGBColor(13, 21, 38)       # #0D1526 - Card navy
C_CARD_ALT = RGBColor(17, 29, 53)   # #111D35 - Slightly lighter card
C_BORDER = RGBColor(0, 212, 255)    # #00D4FF - Neon Cyan
C_BORDER_DARK = RGBColor(30, 41, 59) # #1E293B - Subtle dark border
C_CYAN = RGBColor(0, 212, 255)      # #00D4FF - Accent Cyan
C_BLUE = RGBColor(0, 102, 255)      # #0066FF - Accent Blue
C_GREEN = RGBColor(16, 185, 129)    # #10B981 - Green
C_AMBER = RGBColor(245, 158, 11)    # #F59E0B - Amber
C_RED = RGBColor(239, 68, 68)       # #EF4444 - Red
C_WHITE = RGBColor(255, 255, 255)   # #FFFFFF - White
C_MUTED = RGBColor(148, 163, 184)   # #94A3B8 - Slate muted
C_DIM = RGBColor(100, 116, 139)     # #64748B - Darker muted

FONT_HEADING = "Segoe UI"
FONT_BODY = "Segoe UI"

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ASSETS_DIR = os.path.join(BASE_DIR, "landing", "assets")
IMG_LOGO = os.path.join(ASSETS_DIR, "logo.png")
IMG_SHIELD = os.path.join(ASSETS_DIR, "hero_shield.png")
IMG_BRAIN = os.path.join(ASSETS_DIR, "ai_brain.png")
IMG_ATTACK = os.path.join(ASSETS_DIR, "threat_attack.png")

prs = Presentation()
prs.slide_width = Inches(W_INCHES)
prs.slide_height = Inches(H_INCHES)
blank_layout = prs.slide_layouts[6]

def add_transition(slide):
    xml = '<p:transition xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" spd="med"><p:fade/></p:transition>'
    slide.element.append(parse_xml(xml))

def apply_background(slide):
    bg = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, Inches(W_INCHES), Inches(H_INCHES))
    bg.fill.solid()
    bg.fill.fore_color.rgb = C_BG
    bg.line.color.rgb = C_BG
    return bg

def add_header(slide, kicker_text, title_text, slide_num=None):
    # Top banner / kicker
    kicker_box = slide.shapes.add_textbox(Inches(0.8), Inches(0.4), Inches(11.7), Inches(0.4))
    tf_k = kicker_box.text_frame
    tf_k.word_wrap = True
    tf_k.margin_left = tf_k.margin_top = tf_k.margin_right = tf_k.margin_bottom = 0
    p_k = tf_k.paragraphs[0]
    p_k.text = kicker_text.upper()
    p_k.font.name = FONT_HEADING
    p_k.font.size = Pt(11)
    p_k.font.bold = True
    p_k.font.color.rgb = C_CYAN

    # Main Title
    title_box = slide.shapes.add_textbox(Inches(0.8), Inches(0.75), Inches(11.7), Inches(0.7))
    tf_t = title_box.text_frame
    tf_t.word_wrap = True
    tf_t.margin_left = tf_t.margin_top = tf_t.margin_right = tf_t.margin_bottom = 0
    p_t = tf_t.paragraphs[0]
    p_t.text = title_text
    p_t.font.name = FONT_HEADING
    p_t.font.size = Pt(22)
    p_t.font.bold = True
    p_t.font.color.rgb = C_WHITE

    # Top right mini brand
    brand_box = slide.shapes.add_textbox(Inches(9.5), Inches(0.4), Inches(3.0), Inches(0.4))
    tf_b = brand_box.text_frame
    tf_b.margin_left = tf_b.margin_top = tf_b.margin_right = tf_b.margin_bottom = 0
    p_b = tf_b.paragraphs[0]
    p_b.alignment = PP_ALIGN.RIGHT
    p_b.text = "NetworkGuard AI  |  Pitch Label Startup"
    p_b.font.name = FONT_BODY
    p_b.font.size = Pt(10)
    p_b.font.color.rgb = C_MUTED

def add_card(slide, left, top, width, height, fill_color=C_CARD, border_color=C_BORDER_DARK, border_width=Pt(1)):
    card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
    card.fill.solid()
    card.fill.fore_color.rgb = fill_color
    if border_color:
        card.line.color.rgb = border_color
        card.line.width = border_width
    else:
        card.line.fill.background()
    return card

# -------------------------------------------------------------
# SLIDE 1: HERO / COVER (INTRODUCTION)
# -------------------------------------------------------------
s1 = prs.slides.add_slide(blank_layout)
apply_background(s1)
add_transition(s1)

# Subtle center glowing decorative shape
glow = s1.shapes.add_shape(MSO_SHAPE.OVAL, Inches(4.5), Inches(0.8), Inches(4.3), Inches(4.3))
glow.fill.solid()
glow.fill.fore_color.rgb = RGBColor(10, 25, 60)
glow.line.fill.background()

# Logo
if os.path.exists(IMG_LOGO):
    s1.shapes.add_picture(IMG_LOGO, Inches(5.9), Inches(1.2), width=Inches(1.5), height=Inches(1.5))

# Title
tb = s1.shapes.add_textbox(Inches(1.5), Inches(2.9), Inches(10.3), Inches(1.2))
tf = tb.text_frame
tf.word_wrap = True
p = tf.paragraphs[0]
p.alignment = PP_ALIGN.CENTER
p.text = "NetworkGuard AI"
p.font.name = FONT_HEADING
p.font.size = Pt(44)
p.font.bold = True
p.font.color.rgb = C_WHITE

# Slogan
tb_slog = s1.shapes.add_textbox(Inches(1.5), Inches(3.9), Inches(10.3), Inches(0.6))
tf_s = tb_slog.text_frame
tf_s.word_wrap = True
p_s = tf_s.paragraphs[0]
p_s.alignment = PP_ALIGN.CENTER
p_s.text = "La cybersécurité intelligente pour les PME algériennes"
p_s.font.name = FONT_BODY
p_s.font.size = Pt(20)
p_s.font.color.rgb = C_CYAN

# Tags row
tags_text = [("🔵", "Surveillance réseau"), ("🟢", "Détection IA"), ("🔷", "Tableau de bord clair"), ("🇩🇿", "100% Souverain")]
tag_w = Inches(2.3)
tag_h = Inches(0.5)
total_tags_w = len(tags_text) * Inches(2.4)
start_tag_x = (Inches(W_INCHES) - total_tags_w) / 2
for i, (ic, text) in enumerate(tags_text):
    card = add_card(s1, start_tag_x + i * Inches(2.4), Inches(4.7), tag_w, tag_h, fill_color=C_CARD, border_color=C_BORDER_DARK)
    tb_t = s1.shapes.add_textbox(start_tag_x + i * Inches(2.4), Inches(4.7), tag_w, tag_h)
    p_t = tb_t.text_frame.paragraphs[0]
    p_t.alignment = PP_ALIGN.CENTER
    p_t.text = f"{ic}  {text}"
    p_t.font.name = FONT_BODY
    p_t.font.size = Pt(11)
    p_t.font.color.rgb = C_WHITE

# 3 Stat Cards at bottom
stat_cards = [
    ("100%", "Détection automatisée", C_CYAN),
    ("24h/24", "Suivi continu en temps réel", C_GREEN),
    ("3", "Piliers clés : Collecte, IA, Décision", C_BLUE)
]
c_w = Inches(3.6)
c_h = Inches(1.1)
c_gap = Inches(0.4)
c_start_x = (Inches(W_INCHES) - (3 * c_w + 2 * c_gap)) / 2
for i, (num, desc, col) in enumerate(stat_cards):
    cx = c_start_x + i * (c_w + c_gap)
    add_card(s1, cx, Inches(5.6), c_w, c_h, fill_color=C_CARD, border_color=C_BORDER_DARK)
    tbox = s1.shapes.add_textbox(cx + Inches(0.2), Inches(5.65), c_w - Inches(0.4), c_h - Inches(0.1))
    tf_c = tbox.text_frame
    p_num = tf_c.paragraphs[0]
    p_num.text = num
    p_num.font.name = FONT_HEADING
    p_num.font.size = Pt(22)
    p_num.font.bold = True
    p_num.font.color.rgb = col
    
    p_desc = tf_c.add_paragraph()
    p_desc.text = desc
    p_desc.font.name = FONT_BODY
    p_desc.font.size = Pt(11)
    p_desc.font.color.rgb = C_MUTED

# -------------------------------------------------------------
# SLIDE 2: LE PROBLÈME
# -------------------------------------------------------------
s2 = prs.slides.add_slide(blank_layout)
apply_background(s2)
add_transition(s2)
add_header(s2, "Le problème", "Les PME travaillent en réseau, mais ne voient pas leur réseau.")

# Left Side: Context text & Image
add_card(s2, Inches(0.8), Inches(1.7), Inches(5.6), Inches(5.2), fill_color=C_CARD, border_color=C_BORDER_DARK)
tb_ctx = s2.shapes.add_textbox(Inches(1.1), Inches(1.9), Inches(5.0), Inches(1.4))
tf_ctx = tb_ctx.text_frame
tf_ctx.word_wrap = True
p_ctx = tf_ctx.paragraphs[0]
p_ctx.text = "En Algérie, les cyberattaques augmentent et ciblent en priorité les petites et moyennes entreprises."
p_ctx.font.name = FONT_BODY
p_ctx.font.size = Pt(13)
p_ctx.font.color.rgb = C_WHITE

p_ctx2 = tf_ctx.add_paragraph()
p_ctx2.text = "Les PME n'ont pas de visibilité sur leur trafic, n'ont pas le budget pour des licences étrangères coûteuses (en devises), et manquent d'experts internes pour réagir avant les dégâts."
p_ctx2.font.name = FONT_BODY
p_ctx2.font.size = Pt(11)
p_ctx2.font.color.rgb = C_MUTED
p_ctx2.space_before = Pt(8)

if os.path.exists(IMG_SHIELD):
    s2.shapes.add_picture(IMG_SHIELD, Inches(1.1), Inches(3.4), width=Inches(5.0), height=Inches(3.2))

# Right Side: 4 Problem Cards (2 x 2)
p_cards = [
    ("👁️", "Visibilité faible", "Les appareils connectés et le trafic interne ne sont ni cartographiés ni surveillés.", C_RED),
    ("💰", "Solutions trop chères", "Les solutions du marché (Cisco, Fortinet) sont inaccessibles aux PME locales.", C_AMBER),
    ("⚙️", "Complexité technique", "Les outils existants nécessitent des ingénieurs SecOps certifiés et rares.", C_BLUE),
    ("⏰", "Réaction tardive", "Le piratage n'est découvert qu'après l'arrêt des opérations ou la fuite de données.", C_RED)
]
rx = Inches(6.7)
rc_w = Inches(2.85)
rc_h = Inches(2.45)
for i, (ic, title, desc, col) in enumerate(p_cards):
    col_idx = i % 2
    row_idx = i // 2
    x = rx + col_idx * (rc_w + Inches(0.2))
    y = Inches(1.7) + row_idx * (rc_h + Inches(0.3))
    
    add_card(s2, x, y, rc_w, rc_h, fill_color=C_CARD, border_color=C_BORDER_DARK)
    
    tbox = s2.shapes.add_textbox(x + Inches(0.2), y + Inches(0.2), rc_w - Inches(0.4), rc_h - Inches(0.3))
    tf_p = tbox.text_frame
    tf_p.word_wrap = True
    
    p_ic = tf_p.paragraphs[0]
    p_ic.text = ic
    p_ic.font.size = Pt(26)
    
    p_ti = tf_p.add_paragraph()
    p_ti.text = title
    p_ti.font.name = FONT_HEADING
    p_ti.font.size = Pt(14)
    p_ti.font.bold = True
    p_ti.font.color.rgb = col
    p_ti.space_before = Pt(6)
    
    p_de = tf_p.add_paragraph()
    p_de.text = desc
    p_de.font.name = FONT_BODY
    p_de.font.size = Pt(11)
    p_de.font.color.rgb = C_MUTED
    p_de.space_before = Pt(6)

# -------------------------------------------------------------
# SLIDE 3: LA SOLUTION
# -------------------------------------------------------------
s3 = prs.slides.add_slide(blank_layout)
apply_background(s3)
add_transition(s3)
add_header(s3, "La solution", "Un agent observe le réseau. La plateforme explique, alerte et aide à agir.")

# 3 Steps Flow Cards
steps = [
    ("01", "Collecte", "L'agent Python léger s'installe en quelques minutes sur le réseau sans matériel additionnel ni coupure de service.", C_CYAN),
    ("02", "Analyse IA", "Les modèles de Machine Learning analysent les flux en temps réel, détectent les anomalies et classifient les menaces.", C_BLUE),
    ("03", "Décision", "Le tableau de bord centralise les alertes avec des explications claires et des actions de remédiation immédiates.", C_GREEN)
]
s_w = Inches(3.64)
s_h = Inches(3.4)
s_gap = Inches(0.4)
for i, (num, title, desc, col) in enumerate(steps):
    x = Inches(0.8) + i * (s_w + s_gap)
    y = Inches(1.7)
    add_card(s3, x, y, s_w, s_h, fill_color=C_CARD, border_color=col, border_width=Pt(1.5))
    
    tbox = s3.shapes.add_textbox(x + Inches(0.3), y + Inches(0.3), s_w - Inches(0.6), s_h - Inches(0.5))
    tf_s = tbox.text_frame
    tf_s.word_wrap = True
    
    p_num = tf_s.paragraphs[0]
    p_num.text = num
    p_num.font.name = FONT_HEADING
    p_num.font.size = Pt(36)
    p_num.font.bold = True
    p_num.font.color.rgb = col
    
    p_ti = tf_s.add_paragraph()
    p_ti.text = title
    p_ti.font.name = FONT_HEADING
    p_ti.font.size = Pt(18)
    p_ti.font.bold = True
    p_ti.font.color.rgb = C_WHITE
    p_ti.space_before = Pt(8)
    
    p_de = tf_s.add_paragraph()
    p_de.text = desc
    p_de.font.name = FONT_BODY
    p_de.font.size = Pt(12)
    p_de.font.color.rgb = C_MUTED
    p_de.space_before = Pt(12)

# Bottom 3 Metrics
sol_metrics = [
    ("98%", "Précision de détection", C_CYAN),
    ("100%", "Automatisation complète", C_GREEN),
    ("24/7", "Surveillance sans interruption", C_BLUE)
]
m_w = Inches(3.64)
m_h = Inches(1.3)
for i, (val, label, col) in enumerate(sol_metrics):
    x = Inches(0.8) + i * (m_w + s_gap)
    y = Inches(5.4)
    add_card(s3, x, y, m_w, m_h, fill_color=C_CARD_ALT, border_color=C_BORDER_DARK)
    
    tbox = s3.shapes.add_textbox(x + Inches(0.3), y + Inches(0.2), m_w - Inches(0.6), m_h - Inches(0.3))
    tf_m = tbox.text_frame
    
    p_val = tf_m.paragraphs[0]
    p_val.text = val
    p_val.font.name = FONT_HEADING
    p_val.font.size = Pt(26)
    p_val.font.bold = True
    p_val.font.color.rgb = col
    
    p_lab = tf_m.add_paragraph()
    p_lab.text = label
    p_lab.font.name = FONT_BODY
    p_lab.font.size = Pt(11)
    p_lab.font.color.rgb = C_MUTED

# -------------------------------------------------------------
# SLIDE 4: LE PRODUIT
# -------------------------------------------------------------
s4 = prs.slides.add_slide(blank_layout)
apply_background(s4)
add_transition(s4)
add_header(s4, "Le produit", "Une expérience simple pour un besoin critique.")

# Left image
add_card(s4, Inches(0.8), Inches(1.7), Inches(5.7), Inches(5.2), fill_color=C_CARD, border_color=C_BORDER_DARK)
if os.path.exists(IMG_ATTACK):
    s4.shapes.add_picture(IMG_ATTACK, Inches(1.0), Inches(1.9), width=Inches(5.3), height=Inches(4.2))

# Floating badges at the bottom of left card
b1 = add_card(s4, Inches(1.2), Inches(6.2), Inches(2.2), Inches(0.5), fill_color=C_CARD_ALT, border_color=C_GREEN)
tb1 = s4.shapes.add_textbox(Inches(1.2), Inches(6.2), Inches(2.2), Inches(0.5))
tb1.text_frame.paragraphs[0].text = "🟢 Surveillance en direct"
tb1.text_frame.paragraphs[0].font.size = Pt(10)
tb1.text_frame.paragraphs[0].font.color.rgb = C_WHITE

b2 = add_card(s4, Inches(3.6), Inches(6.2), Inches(2.2), Inches(0.5), fill_color=C_CARD_ALT, border_color=C_CYAN)
tb2 = s4.shapes.add_textbox(Inches(3.6), Inches(6.2), Inches(2.2), Inches(0.5))
tb2.text_frame.paragraphs[0].text = "🧠 IA Détection active"
tb2.text_frame.paragraphs[0].font.size = Pt(10)
tb2.text_frame.paragraphs[0].font.color.rgb = C_WHITE

# Right: 4 feature rows
feat_items = [
    ("📡", "Surveillance en direct", "Suivi continu du trafic réseau, des paquets et des activités suspectes 24h/24 sans latence."),
    ("🧠", "Détection par IA", "Repérage automatique des comportements anormaux, attaques DDoS, scans de ports et intrusions."),
    ("🔍", "Découverte des appareils", "Cartographie automatique de tous les équipements connectés au réseau avec identification des vulnérabilités."),
    ("📊", "Rapports & Alertes claires", "Génération de rapports PDF exécutifs et alertes immédiates avec consignes d'action simples.")
]
f_w = Inches(5.8)
f_h = Inches(1.18)
f_gap = Inches(0.15)
for i, (ic, title, desc) in enumerate(feat_items):
    y = Inches(1.7) + i * (f_h + f_gap)
    add_card(s4, Inches(6.75), y, f_w, f_h, fill_color=C_CARD, border_color=C_BORDER_DARK)
    
    tbox = s4.shapes.add_textbox(Inches(6.95), y + Inches(0.15), f_w - Inches(0.4), f_h - Inches(0.2))
    tf_f = tbox.text_frame
    tf_f.word_wrap = True
    
    p_t = tf_f.paragraphs[0]
    p_t.text = f"{ic}   {title}"
    p_t.font.name = FONT_HEADING
    p_t.font.size = Pt(14)
    p_t.font.bold = True
    p_t.font.color.rgb = C_CYAN
    
    p_d = tf_f.add_paragraph()
    p_d.text = desc
    p_d.font.name = FONT_BODY
    p_d.font.size = Pt(11)
    p_d.font.color.rgb = C_MUTED
    p_d.space_before = Pt(4)

# -------------------------------------------------------------
# SLIDE 5: L'INNOVATION
# -------------------------------------------------------------
s5 = prs.slides.add_slide(blank_layout)
apply_background(s5)
add_transition(s5)
add_header(s5, "L'innovation", "Une cybersécurité plus intelligente, plus locale et plus accessible.")

# Left image
add_card(s5, Inches(0.8), Inches(1.7), Inches(5.7), Inches(5.2), fill_color=C_CARD, border_color=C_BORDER_DARK)
if os.path.exists(IMG_BRAIN):
    s5.shapes.add_picture(IMG_BRAIN, Inches(1.0), Inches(1.9), width=Inches(5.3), height=Inches(4.8))

# Right 3 Innovation Cards
inno_items = [
    ("🤖", "IA avancée pour la cybersécurité", "La plateforme ne se limite pas à afficher des graphes : elle comprend le contexte des paquets grâce à des modèles de Machine Learning (XGBoost + LightGBM + Random Forest) entraînés sur des flux réels.", C_CYAN),
    ("🏢", "Conçu spécifiquement pour la PME", "L'interface élimine le jargon complexe de la cybersécurité. Un gérant ou responsable informatique généraliste peut comprendre la situation et agir immédiatement en un clic.", C_BLUE),
    ("🇩🇿", "Solution 100% algérienne & souveraine", "Répond aux impératifs de souveraineté numérique : données stockées et traitées localement, facturation en Dinars (DZD) sans devises, support client sur place.", C_GREEN)
]
in_w = Inches(5.8)
in_h = Inches(1.6)
in_gap = Inches(0.2)
for i, (ic, title, desc, col) in enumerate(inno_items):
    y = Inches(1.7) + i * (in_h + in_gap)
    add_card(s5, Inches(6.75), y, in_w, in_h, fill_color=C_CARD, border_color=col, border_width=Pt(1.2))
    
    tbox = s5.shapes.add_textbox(Inches(7.0), y + Inches(0.2), in_w - Inches(0.5), in_h - Inches(0.3))
    tf_in = tbox.text_frame
    tf_in.word_wrap = True
    
    p_ti = tf_in.paragraphs[0]
    p_ti.text = f"{ic}  {title}"
    p_ti.font.name = FONT_HEADING
    p_ti.font.size = Pt(14)
    p_ti.font.bold = True
    p_ti.font.color.rgb = col
    
    p_de = tf_in.add_paragraph()
    p_de.text = desc
    p_de.font.name = FONT_BODY
    p_de.font.size = Pt(11)
    p_de.font.color.rgb = C_MUTED
    p_de.space_before = Pt(6)

# -------------------------------------------------------------
# SLIDE 6: ÉTAT D'AVANCEMENT
# -------------------------------------------------------------
s6 = prs.slides.add_slide(blank_layout)
apply_background(s6)
add_transition(s6)
add_header(s6, "État d'avancement", "Le projet existe déjà et fonctionne concrètement.")

adv_items = [
    ("✓ Validé", "100%", "Plateforme Web & Dashboard", "Tableau de bord interactif React, suivi des menaces en direct, gestion multi-entreprises, rapports PDF et paramètres de sécurité.", C_GREEN),
    ("✓ Validé", "100%", "Backend & Moteur API", "Architecture FastAPI performante, base de données relationnelle sécurisée, authentification JWT/Argon2id, WebSocket temps réel.", C_GREEN),
    ("✓ Validé", "100%", "Agent Réseau Léger", "Agent Python avec Scapy, extraction de 80+ features réseau, enrôlement automatique, détection locale et transmission chiffrée.", C_GREEN),
    ("→ Prochaine étape", "35%", "Tests Pilotes sur le Terrain", "Déploiement en conditions réelles chez les premières PME partenaires pour valider l'ergonomie et affiner les seuils d'alerte.", C_AMBER)
]
a_w = Inches(5.7)
a_h = Inches(2.4)
for i, (pill, pct, title, desc, col) in enumerate(adv_items):
    col_idx = i % 2
    row_idx = i // 2
    x = Inches(0.8) + col_idx * (a_w + Inches(0.35))
    y = Inches(1.7) + row_idx * (a_h + Inches(0.35))
    
    add_card(s6, x, y, a_w, a_h, fill_color=C_CARD, border_color=C_BORDER_DARK)
    
    # Progress Bar background
    pb_bg = s6.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, x + Inches(0.3), y + a_h - Inches(0.35), a_w - Inches(0.6), Inches(0.12))
    pb_bg.fill.solid()
    pb_bg.fill.fore_color.rgb = RGBColor(30, 41, 59)
    pb_bg.line.fill.background()
    
    # Progress Bar Fill
    fill_w = (a_w - Inches(0.6)) * (1.0 if pct == "100%" else 0.35)
    pb_fill = s6.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, x + Inches(0.3), y + a_h - Inches(0.35), fill_w, Inches(0.12))
    pb_fill.fill.solid()
    pb_fill.fill.fore_color.rgb = col
    pb_fill.line.fill.background()
    
    tbox = s6.shapes.add_textbox(x + Inches(0.3), y + Inches(0.2), a_w - Inches(0.6), a_h - Inches(0.6))
    tf_a = tbox.text_frame
    tf_a.word_wrap = True
    
    p_pill = tf_a.paragraphs[0]
    p_pill.text = f"{pill}  ({pct})"
    p_pill.font.name = FONT_BODY
    p_pill.font.size = Pt(11)
    p_pill.font.bold = True
    p_pill.font.color.rgb = col
    
    p_ti = tf_a.add_paragraph()
    p_ti.text = title
    p_ti.font.name = FONT_HEADING
    p_ti.font.size = Pt(16)
    p_ti.font.bold = True
    p_ti.font.color.rgb = C_WHITE
    p_ti.space_before = Pt(4)
    
    p_de = tf_a.add_paragraph()
    p_de.text = desc
    p_de.font.name = FONT_BODY
    p_de.font.size = Pt(11)
    p_de.font.color.rgb = C_MUTED
    p_de.space_before = Pt(6)

# -------------------------------------------------------------
# SLIDE 7: MARCHÉ CIBLE
# -------------------------------------------------------------
s7 = prs.slides.add_slide(blank_layout)
apply_background(s7)
add_transition(s7)
add_header(s7, "Marché cible", "Des clients concrets et un potentiel massif en Algérie.")

# Left Chart Card
add_card(s7, Inches(0.8), Inches(1.7), Inches(6.8), Inches(5.2), fill_color=C_CARD, border_color=C_BORDER_DARK)
tb_ct = s7.shapes.add_textbox(Inches(1.1), Inches(1.9), Inches(6.2), Inches(0.5))
tb_ct.text_frame.paragraphs[0].text = "Potentiel d'adoption par secteur cible"
tb_ct.text_frame.paragraphs[0].font.name = FONT_HEADING
tb_ct.text_frame.paragraphs[0].font.size = Pt(15)
tb_ct.text_frame.paragraphs[0].font.bold = True
tb_ct.text_frame.paragraphs[0].font.color.rgb = C_WHITE

sectors = [
    ("PME tertiaires & commerciales", 0.92, "92%"),
    ("Écoles & Instituts privés", 0.85, "85%"),
    ("Cliniques & Centres médicaux", 0.78, "78%"),
    ("Cabinets juridiques & comptables", 0.70, "70%"),
    ("PME industrielles & logistique", 0.65, "65%")
]
for i, (name, val, label) in enumerate(sectors):
    sy = Inches(2.55) + i * Inches(0.8)
    
    # Label
    tbl = s7.shapes.add_textbox(Inches(1.1), sy, Inches(3.2), Inches(0.35))
    tbl.text_frame.paragraphs[0].text = name
    tbl.text_frame.paragraphs[0].font.size = Pt(11)
    tbl.text_frame.paragraphs[0].font.color.rgb = C_MUTED
    
    # Bar BG
    b_bg = s7.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(4.3), sy + Inches(0.06), Inches(2.7), Inches(0.2))
    b_bg.fill.solid()
    b_bg.fill.fore_color.rgb = RGBColor(30, 41, 59)
    b_bg.line.fill.background()
    
    # Bar Fill
    b_fl = s7.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(4.3), sy + Inches(0.06), Inches(2.7 * val), Inches(0.2))
    b_fl.fill.solid()
    b_fl.fill.fore_color.rgb = C_CYAN
    b_fl.line.fill.background()
    
    # Pct
    tbp = s7.shapes.add_textbox(Inches(7.1), sy, Inches(0.5), Inches(0.35))
    tbp.text_frame.paragraphs[0].text = label
    tbp.text_frame.paragraphs[0].font.bold = True
    tbp.text_frame.paragraphs[0].font.size = Pt(11)
    tbp.text_frame.paragraphs[0].font.color.rgb = C_WHITE

# Right Highlights (3 Cards)
h_cards = [
    ("250 000+", "PME enregistrées en Algérie", "Un vivier d'entreprises en pleine digitalisation nécessitant une protection."),
    ("70%", "Entreprises sans protection réseau", "Dépourvues d'outils de détection dédiés, vulnérables aux ransomwares."),
    ("15 Mds DA", "Taille du marché adressable", "Opportunité économique majeure pour une solution locale souveraine.")
]
hx = Inches(7.85)
hw = Inches(4.68)
hh = Inches(1.58)
hgap = Inches(0.23)
for i, (val, title, desc) in enumerate(h_cards):
    hy = Inches(1.7) + i * (hh + hgap)
    add_card(s7, hx, hy, hw, hh, fill_color=C_CARD, border_color=C_BORDER_DARK)
    
    tbox = s7.shapes.add_textbox(hx + Inches(0.3), hy + Inches(0.2), hw - Inches(0.6), hh - Inches(0.3))
    tf_h = tbox.text_frame
    tf_h.word_wrap = True
    
    p_v = tf_h.paragraphs[0]
    p_v.text = val
    p_v.font.name = FONT_HEADING
    p_v.font.size = Pt(24)
    p_v.font.bold = True
    p_v.font.color.rgb = C_CYAN
    
    p_t = tf_h.add_paragraph()
    p_t.text = title
    p_t.font.name = FONT_HEADING
    p_t.font.size = Pt(13)
    p_t.font.bold = True
    p_t.font.color.rgb = C_WHITE
    p_t.space_before = Pt(4)
    
    p_d = tf_h.add_paragraph()
    p_d.text = desc
    p_d.font.name = FONT_BODY
    p_d.font.size = Pt(10)
    p_d.font.color.rgb = C_MUTED
    p_d.space_before = Pt(4)

# -------------------------------------------------------------
# SLIDE 8: MODÈLE ÉCONOMIQUE
# -------------------------------------------------------------
s8 = prs.slides.add_slide(blank_layout)
apply_background(s8)
add_transition(s8)
add_header(s8, "Modèle économique", "Un abonnement SaaS simple, qui évolue avec l'entreprise.")

plans = [
    ("Basic", "Petite structure", "15 000 DA", "/ mois", [
        ("✓", "Surveillance réseau de base"),
        ("✓", "Détection anomalies essentielles"),
        ("✓", "Alertes par e-mail"),
        ("✓", "Tableau de bord unifié"),
        ("✗", "Rapports PDF exécutifs"),
        ("✗", "Support prioritaire")
    ], False, C_BORDER_DARK),
    ("Pro", "PME active (Recommandé)", "45 000 DA", "/ mois", [
        ("✓", "Tout le forfait Basic inclus"),
        ("✓", "Détection IA avancée (Multi-modèles)"),
        ("✓", "Cartographie & découverte des appareils"),
        ("✓", "Rapports d'audit PDF automatiques"),
        ("✓", "Historique 90 jours complet"),
        ("✓", "Support technique prioritaire")
    ], True, C_CYAN),
    ("Enterprise", "Grande organisation / Multi-sites", "Sur devis", "sur mesure", [
        ("✓", "Tout le forfait Pro inclus"),
        ("✓", "Multi-sites et multi-agents illimités"),
        ("✓", "Support dédié 24h/24 7j/7"),
        ("✓", "Accès API & intégration SIEM"),
        ("✓", "Règles de sécurité sur mesure"),
        ("✓", "Accompagnement & audit sur site")
    ], False, C_BORDER_DARK)
]

p_w = Inches(3.64)
p_h = Inches(5.2)
p_gap = Inches(0.4)
for i, (name, target, price, period, feats, is_feat, col) in enumerate(plans):
    px = Inches(0.8) + i * (p_w + p_gap)
    py = Inches(1.7)
    
    fill = C_CARD_ALT if is_feat else C_CARD
    add_card(s8, px, py, p_w, p_h, fill_color=fill, border_color=col, border_width=Pt(2 if is_feat else 1))
    
    tbox = s8.shapes.add_textbox(px + Inches(0.3), py + Inches(0.3), p_w - Inches(0.6), p_h - Inches(0.5))
    tf_pl = tbox.text_frame
    tf_pl.word_wrap = True
    
    if is_feat:
        p_badge = tf_pl.paragraphs[0]
        p_badge.text = "★ RECOMMANDÉ POUR PME"
        p_badge.font.name = FONT_HEADING
        p_badge.font.size = Pt(9)
        p_badge.font.bold = True
        p_badge.font.color.rgb = C_CYAN
        
        p_nm = tf_pl.add_paragraph()
    else:
        p_nm = tf_pl.paragraphs[0]
        
    p_nm.text = name
    p_nm.font.name = FONT_HEADING
    p_nm.font.size = Pt(22)
    p_nm.font.bold = True
    p_nm.font.color.rgb = C_WHITE
    
    p_tg = tf_pl.add_paragraph()
    p_tg.text = target
    p_tg.font.name = FONT_BODY
    p_tg.font.size = Pt(11)
    p_tg.font.color.rgb = C_MUTED
    p_tg.space_before = Pt(2)
    
    p_pr = tf_pl.add_paragraph()
    p_pr.text = f"{price} {period}"
    p_pr.font.name = FONT_HEADING
    p_pr.font.size = Pt(18)
    p_pr.font.bold = True
    p_pr.font.color.rgb = C_CYAN if is_feat else C_WHITE
    p_pr.space_before = Pt(10)
    
    p_div = tf_pl.add_paragraph()
    p_div.text = "—" * 20
    p_div.font.size = Pt(8)
    p_div.font.color.rgb = C_BORDER_DARK
    p_div.space_before = Pt(4)
    
    for check, f_text in feats:
        pf = tf_pl.add_paragraph()
        pf.text = f"{check}  {f_text}"
        pf.font.name = FONT_BODY
        pf.font.size = Pt(10)
        pf.font.color.rgb = C_GREEN if check == "✓" else C_DIM
        pf.space_before = Pt(6)

# -------------------------------------------------------------
# SLIDE 9: ROADMAP
# -------------------------------------------------------------
s9 = prs.slides.add_slide(blank_layout)
apply_background(s9)
add_transition(s9)
add_header(s9, "Roadmap", "Un chemin clair : du prototype à la startup leader.")

roadmap_steps = [
    ("Étape 1", "Prototype fonctionnel", "Terminé", "Tableau de bord, backend, agent de surveillance et modèles d'IA opérationnels.", C_GREEN),
    ("Étape 2", "Tests sur le terrain", "En cours", "Déploiement pilote chez 5 PME partenaires pour valider l'expérience en réel.", C_CYAN),
    ("Étape 3", "Création de la startup", "T1 2027", "Obtention du Label Startup, packaging commercial, premiers abonnements.", C_BLUE),
    ("Étape 4", "Croissance & Scale", "T3 2027", "Enrichissement des modèles IA, partenariats télécoms et déploiement national.", C_PURPLE := RGBColor(168, 85, 247))
]

rm_w = Inches(2.7)
rm_h = Inches(4.8)
rm_gap = Inches(0.3)
for i, (step, title, status, desc, col) in enumerate(roadmap_steps):
    rx = Inches(0.8) + i * (rm_w + rm_gap)
    ry = Inches(1.9)
    
    add_card(s9, rx, ry, rm_w, rm_h, fill_color=C_CARD, border_color=col, border_width=Pt(1.5))
    
    tbox = s9.shapes.add_textbox(rx + Inches(0.25), ry + Inches(0.3), rm_w - Inches(0.5), rm_h - Inches(0.5))
    tf_r = tbox.text_frame
    tf_r.word_wrap = True
    
    p_st = tf_r.paragraphs[0]
    p_st.text = step.upper()
    p_st.font.name = FONT_HEADING
    p_st.font.size = Pt(11)
    p_st.font.bold = True
    p_st.font.color.rgb = col
    
    # Status badge
    p_badge = tf_r.add_paragraph()
    p_badge.text = f"[ {status} ]"
    p_badge.font.name = FONT_BODY
    p_badge.font.size = Pt(10)
    p_badge.font.bold = True
    p_badge.font.color.rgb = C_WHITE
    p_badge.space_before = Pt(4)
    
    p_ti = tf_r.add_paragraph()
    p_ti.text = title
    p_ti.font.name = FONT_HEADING
    p_ti.font.size = Pt(16)
    p_ti.font.bold = True
    p_ti.font.color.rgb = C_WHITE
    p_ti.space_before = Pt(12)
    
    p_de = tf_r.add_paragraph()
    p_de.text = desc
    p_de.font.name = FONT_BODY
    p_de.font.size = Pt(11)
    p_de.font.color.rgb = C_MUTED
    p_de.space_before = Pt(14)

# -------------------------------------------------------------
# SLIDE 10: DEMANDE DU LABEL STARTUP
# -------------------------------------------------------------
s10 = prs.slides.add_slide(blank_layout)
apply_background(s10)
add_transition(s10)
add_header(s10, "Demande de labellisation", "Pourquoi NetworkGuard AI mérite le Label Startup ?")

# Main big summary card
main_card = add_card(s10, Inches(0.8), Inches(1.7), Inches(11.7), Inches(5.2), fill_color=C_CARD, border_color=C_CYAN, border_width=Pt(1.5))

tbox_main = s10.shapes.add_textbox(Inches(1.2), Inches(2.0), Inches(11.0), Inches(1.5))
tf_m = tbox_main.text_frame
tf_m.word_wrap = True

p_m1 = tf_m.paragraphs[0]
p_m1.text = "Une solution innovante, rentable et à fort impact pour la souveraineté numérique."
p_m1.font.name = FONT_HEADING
p_m1.font.size = Pt(22)
p_m1.font.bold = True
p_m1.font.color.rgb = C_WHITE

p_m2 = tf_m.add_paragraph()
p_m2.text = "NetworkGuard AI réunit tous les critères d'éligibilité au Label Startup : innovation technologique forte basée sur l'IA, réponse à un besoin critique non couvert chez les PME algériennes, modèle économique scalable et prototype entièrement fonctionnel déjà développé."
p_m2.font.name = FONT_BODY
p_m2.font.size = Pt(13)
p_m2.font.color.rgb = C_MUTED
p_m2.space_before = Pt(10)

# 5 Core pillars cards
pillars = [
    ("🚀", "Innovation IA", "Modèles ML entraînés"),
    ("🛡️", "Besoin réel", "PME non protégées"),
    ("📈", "Marché 15 Mds", "Scalabilité SaaS"),
    ("⚙️", "MVP prêt", "Code testé & validé"),
    ("🇩🇿", "Souveraineté", "100% Local & DZD")
]
pil_w = Inches(2.05)
pil_h = Inches(1.6)
pil_gap = Inches(0.2)
pil_start_x = Inches(1.2)
for i, (ic, title, desc) in enumerate(pillars):
    px = pil_start_x + i * (pil_w + pil_gap)
    py = Inches(3.9)
    add_card(s10, px, py, pil_w, pil_h, fill_color=C_CARD_ALT, border_color=C_BORDER_DARK)
    
    tb_p = s10.shapes.add_textbox(px + Inches(0.15), py + Inches(0.15), pil_w - Inches(0.3), pil_h - Inches(0.3))
    tf_p = tb_p.text_frame
    tf_p.word_wrap = True
    
    p_ic = tf_p.paragraphs[0]
    p_ic.text = ic
    p_ic.font.size = Pt(20)
    
    p_ti = tf_p.add_paragraph()
    p_ti.text = title
    p_ti.font.name = FONT_HEADING
    p_ti.font.size = Pt(12)
    p_ti.font.bold = True
    p_ti.font.color.rgb = C_CYAN
    p_ti.space_before = Pt(4)
    
    p_de = tf_p.add_paragraph()
    p_de.text = desc
    p_de.font.name = FONT_BODY
    p_de.font.size = Pt(9.5)
    p_de.font.color.rgb = C_MUTED
    p_de.space_before = Pt(2)

# Bottom callout
tbox_end = s10.shapes.add_textbox(Inches(1.2), Inches(5.8), Inches(11.0), Inches(0.8))
tf_e = tbox_end.text_frame
p_e = tf_e.paragraphs[0]
p_e.alignment = PP_ALIGN.CENTER
p_e.text = "Merci pour votre attention  —  Place aux questions & Démonstration en direct"
p_e.font.name = FONT_HEADING
p_e.font.size = Pt(15)
p_e.font.bold = True
p_e.font.color.rgb = C_GREEN

# -------------------------------------------------------------
# Save Presentation
# -------------------------------------------------------------
output_path = os.path.join(BASE_DIR, "NetworkGuard_AI_Pitch_Label_Startup.pptx")
prs.save(output_path)
print(f"Presentation saved successfully to: {output_path}")
