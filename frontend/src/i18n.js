import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';

const STORAGE_KEY = 'networkguard_language';

export const LANGUAGES = [
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'العربية' },
];

const translations = {
  fr: {
    'nav.features': 'Fonctionnalités',
    'nav.stats': 'Statistiques',
    'nav.how': 'Fonctionnement',
    'nav.pricing': 'Tarifs',
    'nav.testimonials': 'Témoignages',
    'nav.login': 'Se connecter',
    'nav.backHome': "Retour à l'accueil",
    'nav.demoFree': 'Démo gratuite',
    'hero.systemActive': 'Système actif',
    'hero.aiVersion': 'IA v2.0',
    'hero.uptime': 'Temps de réponse',
    'hero.titlePrefix': 'La sécurité',
    'hero.description': "Protégez votre infrastructure avec notre plateforme de cybersécurité alimentée par l'IA (en cours de développement).",
    'hero.startFree': 'Commencer gratuitement',
    'hero.viewDemo': 'Voir la démo',
    'hero.smeProtected': 'PME Protégées',
    'hero.aiPrecision': 'Précision IA',
    'hero.detection': 'Détection',
    'hero.monitoring': 'Surveillance',
    'login.title': 'Connexion',
    'login.subtitle': 'Tableau de bord IA',
    'login.secured': 'Sécurisé',
    'login.aiActive': 'IA Active',
    'login.scans': '47 scans',
    'login.online': 'En ligne',
    'login.email': 'Email',
    'login.password': 'Mot de passe',
    'login.submit': 'Accéder au système',
    'login.verifying': 'VÉRIFICATION...',
    'login.fillAll': 'Veuillez remplir tous les champs',
    'login.invalidSession': 'Session invalide. Veuillez vous reconnecter.',
    'login.expired': 'Abonnement expiré depuis {days} jours.',
    'login.incorrect': 'Identifiants incorrects',
    'login.offline': 'Serveur hors ligne',
    'login.demoHint': 'demo: admin@networkguard.dz / admin123',
    'features.title': 'Pourquoi NetworkGuard ?',
    'features.subtitle': 'Une plateforme IA tout-en-un pour protéger votre entreprise des cybermenaces.',
    'features.proactive.title': 'Détection proactive',
    'features.proactive.desc': "Identifiez les menaces avant qu'elles n'impactent votre réseau.",
    'features.alerts.title': 'Alertes en temps réel',
    'features.alerts.desc': 'SMS, email, notification mobile - ne manquez aucune menace.',
    'features.ai.title': 'IA adaptative',
    'features.ai.desc': 'Notre moteur apprend en continu pour contrer les nouvelles attaques.',
    'features.layers.title': 'Protection multicouche',
    'features.layers.desc': 'Firewall, IDS/IPS, anti-malware intégrés.',
    'features.encryption.title': 'Chiffrement avancé',
    'features.encryption.desc': 'Données chiffrées de bout en bout.',
    'features.reports.title': 'Rapports détaillés',
    'features.reports.desc': "Tableaux de bord pour suivre votre sécurité en un coup d'oeil.",
    'how.title': 'Comment ça marche ?',
    'how.signup.title': 'Inscrivez-vous',
    'how.signup.desc': 'Créez votre compte en 30 secondes.',
    'how.devices.title': 'Connectez vos appareils',
    'how.devices.desc': 'Ajoutez serveurs, postes, IoT.',
    'how.protect.title': 'Activez la protection',
    'how.protect.desc': "Lancez l'analyse IA en un clic.",
    'how.alerts.title': 'Recevez des alertes',
    'how.alerts.desc': 'Soyez notifié en temps réel.',
    'testimonials.title': 'Ils nous font confiance',
    'footer.rights': '© 2025 Tous droits réservés.',
    'footer.product': 'Produit',
    'footer.company': 'Société',
    'footer.about': 'À propos',
    'footer.blog': 'Blog',
    'footer.contact': 'Contact',
    'sidebar.dashboard': 'Dashboard',
    'sidebar.threats': 'Threats',
    'sidebar.devices': 'Devices',
    'sidebar.agent': 'Network Agent',
    'sidebar.reports': 'Reports',
    'sidebar.settings': 'Settings',
    'sidebar.logout': 'Logout',
    'dashboard.title': 'Security Dashboard',
    'dashboard.protected': 'System Protected',
    'dashboard.threatsBlocked': 'Threats Blocked',
    'dashboard.monitoredDevices': 'Monitored Devices',
    'dashboard.activeAlerts': 'Active Alerts',
    'dashboard.securityScore': 'Security Score',
    'dashboard.traffic': 'Real-Time Network Traffic',
    'dashboard.threatTypes': 'Threat Types',
    'dashboard.recentAlerts': 'Recent Alerts',
    'dashboard.noAlerts': 'No active alerts',
    'dashboard.networkDevices': 'Network Devices',
    'dashboard.waitingAgent': 'Waiting for agent data...',
    'dashboard.secure': 'Secure',
    'dashboard.caution': 'Caution',
    'dashboard.danger': 'Danger',
    'common.language': 'Langue',
    'common.refresh': 'Actualiser',
    'common.loading': 'Chargement...',
    'common.all': 'Tous',
    'common.total': 'Total',
    'common.noData': 'Aucune donnée',
    'level.critical': 'Critique',
    'level.warning': 'Alerte',
    'level.info': 'Info',
    'level.safe': 'Sûr',
    'agent.title': 'Agent réseau — Surveillance temps réel',
    'agent.lastUpdate': 'Dernière mise à jour : {time}',
    'agent.waiting': 'En attente de données...',
    'agent.autoOn': 'AUTO ON',
    'agent.autoOff': 'AUTO OFF',
    'agent.refreshing': 'Actualisation...',
    'agent.backendError': 'Impossible de joindre le backend.',
    'agent.enrollTitle': 'Activer un nouvel agent',
    'agent.enrollHelp': 'Créez un code, puis lancez NetworkGuardAgent.exe ou python agent.py et collez le code.',
    'agent.devicePlaceholder': 'Nom de l\'appareil (ex: Serveur Compta)',
    'agent.createToken': 'Créer un code d\'activation',
    'agent.creating': 'Création...',
    'agent.copyOnce': 'Copiez le code maintenant (affiché une seule fois) :',
    'agent.copy': 'Copier',
    'agent.registered': 'Agents enregistrés ({count})',
    'agent.events': 'Événements détectés',
    'agent.criticalThreats': 'Menaces critiques',
    'agent.warnings': 'Alertes',
    'agent.normalTraffic': 'Trafic normal',
    'agent.aiTitle': 'Analyse IA temps réel',
    'agent.noThreats': 'Aucune menace détectée. Votre réseau semble sécurisé.',
    'agent.eventsCount': '{count} événement(s) enregistré(s).',
    'agent.activeThreats': 'Menaces actives',
    'agent.systemHealthy': 'Système sain',
    'agent.recentEvents': 'Événements récents',
    'agent.noAgentData': 'Aucune donnée reçue de l\'agent',
    'agent.colLevel': 'Niveau',
    'agent.colType': 'Type',
    'agent.colIp': 'IP source',
    'agent.colPort': 'Port',
    'agent.colPkts': 'pkt/s',
    'agent.colTime': 'Horodatage',
    'threats.title': 'Centre des menaces',
    'threats.subtitle': 'Historique complet des menaces détectées',
    'threats.loadError': 'Impossible de charger l\'historique.',
    'threats.noThreats': 'Aucune menace trouvée',
    'threats.colId': 'ID',
    'threats.colIp': 'IP source',
    'threats.colDstIp': 'IP destination',
    'threats.colType': 'Type',
    'threats.colLevel': 'Niveau',
    'threats.colPort': 'Port',
    'threats.colScore': 'Score',
    'threats.colDate': 'Date',
    'devices.title': 'Gestion des appareils',
    'devices.subtitle': 'Surveillance des appareils en temps réel',
    'devices.connected': 'Connecté',
    'devices.noAction': 'Aucune action requise',
    'devices.monitor': 'Surveiller',
    'devices.urgent': 'Action urgente !',
  },
  en: {
    'nav.features': 'Features',
    'nav.stats': 'Statistics',
    'nav.how': 'How it works',
    'nav.pricing': 'Pricing',
    'nav.testimonials': 'Testimonials',
    'nav.login': 'Log in',
    'nav.backHome': 'Back to home',
    'nav.demoFree': 'Free demo',
    'hero.systemActive': 'System active',
    'hero.aiVersion': 'AI v2.0',
    'hero.uptime': 'Response time',
    'hero.titlePrefix': 'Security',
    'hero.description': 'Protect your infrastructure with our AI-powered cybersecurity platform (in development).',
    'hero.startFree': 'Start for free',
    'hero.viewDemo': 'View demo',
    'hero.smeProtected': 'Protected SMEs',
    'hero.aiPrecision': 'AI Precision',
    'hero.detection': 'Detection',
    'hero.monitoring': 'Monitoring',
    'login.title': 'Login',
    'login.subtitle': 'AI dashboard',
    'login.secured': 'Secured',
    'login.aiActive': 'AI Active',
    'login.scans': '47 scans',
    'login.online': 'Online',
    'login.email': 'Email',
    'login.password': 'Password',
    'login.submit': 'Access system',
    'login.verifying': 'VERIFYING...',
    'login.fillAll': 'Please fill in all fields',
    'login.invalidSession': 'Invalid session. Please log in again.',
    'login.expired': 'Subscription expired {days} days ago.',
    'login.incorrect': 'Incorrect credentials',
    'login.offline': 'Server offline',
    'login.demoHint': 'demo: admin@networkguard.dz / admin123',
    'features.title': 'Why NetworkGuard?',
    'features.subtitle': 'An all-in-one AI platform to protect your company from cyber threats.',
    'features.proactive.title': 'Proactive detection',
    'features.proactive.desc': 'Identify threats before they impact your network.',
    'features.alerts.title': 'Real-time alerts',
    'features.alerts.desc': 'SMS, email, mobile notification - never miss a threat.',
    'features.ai.title': 'Adaptive AI',
    'features.ai.desc': 'Our engine keeps learning to counter new attacks.',
    'features.layers.title': 'Multilayer protection',
    'features.layers.desc': 'Built-in firewall, IDS/IPS, and anti-malware.',
    'features.encryption.title': 'Advanced encryption',
    'features.encryption.desc': 'End-to-end encrypted data.',
    'features.reports.title': 'Detailed reports',
    'features.reports.desc': 'Dashboards to track your security at a glance.',
    'how.title': 'How does it work?',
    'how.signup.title': 'Sign up',
    'how.signup.desc': 'Create your account in 30 seconds.',
    'how.devices.title': 'Connect your devices',
    'how.devices.desc': 'Add servers, workstations, and IoT.',
    'how.protect.title': 'Activate protection',
    'how.protect.desc': 'Start AI analysis with one click.',
    'how.alerts.title': 'Receive alerts',
    'how.alerts.desc': 'Get notified in real time.',
    'testimonials.title': 'Trusted by teams',
    'footer.rights': '© 2025 All rights reserved.',
    'footer.product': 'Product',
    'footer.company': 'Company',
    'footer.about': 'About',
    'footer.blog': 'Blog',
    'footer.contact': 'Contact',
    'sidebar.dashboard': 'Dashboard',
    'sidebar.threats': 'Threats',
    'sidebar.devices': 'Devices',
    'sidebar.agent': 'Network Agent',
    'sidebar.reports': 'Reports',
    'sidebar.settings': 'Settings',
    'sidebar.logout': 'Logout',
    'dashboard.title': 'Security Dashboard',
    'dashboard.protected': 'System Protected',
    'dashboard.threatsBlocked': 'Threats Blocked',
    'dashboard.monitoredDevices': 'Monitored Devices',
    'dashboard.activeAlerts': 'Active Alerts',
    'dashboard.securityScore': 'Security Score',
    'dashboard.traffic': 'Real-Time Network Traffic',
    'dashboard.threatTypes': 'Threat Types',
    'dashboard.recentAlerts': 'Recent Alerts',
    'dashboard.noAlerts': 'No active alerts',
    'dashboard.networkDevices': 'Network Devices',
    'dashboard.waitingAgent': 'Waiting for agent data...',
    'dashboard.secure': 'Secure',
    'dashboard.caution': 'Caution',
    'dashboard.danger': 'Danger',
    'common.language': 'Language',
    'common.refresh': 'Refresh',
    'common.loading': 'Loading...',
    'common.all': 'All',
    'common.total': 'Total',
    'common.noData': 'No data',
    'level.critical': 'Critical',
    'level.warning': 'Warning',
    'level.info': 'Info',
    'level.safe': 'Safe',
    'agent.title': 'Network Agent — Real-Time Monitoring',
    'agent.lastUpdate': 'Last update: {time}',
    'agent.waiting': 'Waiting for data...',
    'agent.autoOn': 'AUTO ON',
    'agent.autoOff': 'AUTO OFF',
    'agent.refreshing': 'Refreshing...',
    'agent.backendError': 'Cannot reach backend.',
    'agent.enrollTitle': 'Activate a new agent',
    'agent.enrollHelp': 'Create a code, then run NetworkGuardAgent.exe or python agent.py and paste the code when prompted.',
    'agent.devicePlaceholder': 'Device name (e.g. Accounting Server)',
    'agent.createToken': 'Create activation code',
    'agent.creating': 'Creating...',
    'agent.copyOnce': 'Copy the code now (shown once):',
    'agent.copy': 'Copy',
    'agent.registered': 'Registered agents ({count})',
    'agent.events': 'Events Detected',
    'agent.criticalThreats': 'Critical Threats',
    'agent.warnings': 'Warnings',
    'agent.normalTraffic': 'Normal Traffic',
    'agent.aiTitle': 'AI Real-Time Analysis',
    'agent.noThreats': 'No threats detected. Your network appears secure.',
    'agent.eventsCount': '{count} event(s) recorded.',
    'agent.activeThreats': 'Active Threats',
    'agent.systemHealthy': 'System Healthy',
    'agent.recentEvents': 'Recent Events',
    'agent.noAgentData': 'No data received from agent',
    'agent.colLevel': 'Level',
    'agent.colType': 'Type',
    'agent.colIp': 'Source IP',
    'agent.colPort': 'Port',
    'agent.colPkts': 'pkts/s',
    'agent.colTime': 'Timestamp',
    'threats.title': 'Threat Center',
    'threats.subtitle': 'Full history of detected threats',
    'threats.loadError': 'Cannot load threat history.',
    'threats.noThreats': 'No threats found',
    'threats.colId': 'ID',
    'threats.colIp': 'Source IP',
    'threats.colDstIp': 'Destination IP',
    'threats.colType': 'Threat Type',
    'threats.colLevel': 'Level',
    'threats.colPort': 'Port',
    'threats.colScore': 'Score',
    'threats.colDate': 'Date',
    'devices.title': 'Device Management',
    'devices.subtitle': 'Real-time network device monitoring',
    'devices.connected': 'Connected',
    'devices.noAction': 'No action required',
    'devices.monitor': 'Monitor',
    'devices.urgent': 'Urgent action!',
  },
  ar: {
    'nav.features': 'الميزات',
    'nav.stats': 'الإحصائيات',
    'nav.how': 'طريقة العمل',
    'nav.pricing': 'الأسعار',
    'nav.testimonials': 'آراء العملاء',
    'nav.login': 'تسجيل الدخول',
    'nav.backHome': 'العودة للرئيسية',
    'nav.demoFree': 'تجربة مجانية',
    'hero.systemActive': 'النظام نشط',
    'hero.aiVersion': 'الذكاء الاصطناعي v2.0',
    'hero.uptime': 'وقت الاستجابة',
    'hero.titlePrefix': 'الأمان',
    'hero.description': 'احمِ بنيتك التحتية بمنصة أمن سيبراني مدعومة بالذكاء الاصطناعي (قيد التطوير).',
    'hero.startFree': 'ابدأ مجانًا',
    'hero.viewDemo': 'شاهد العرض',
    'hero.smeProtected': 'شركات محمية',
    'hero.aiPrecision': 'دقة الذكاء الاصطناعي',
    'hero.detection': 'الكشف',
    'hero.monitoring': 'المراقبة',
    'login.title': 'تسجيل الدخول',
    'login.subtitle': 'لوحة تحكم ذكية',
    'login.secured': 'آمن',
    'login.aiActive': 'الذكاء نشط',
    'login.scans': '47 فحصًا',
    'login.online': 'متصل',
    'login.email': 'البريد الإلكتروني',
    'login.password': 'كلمة المرور',
    'login.submit': 'الدخول إلى النظام',
    'login.verifying': 'جار التحقق...',
    'login.fillAll': 'يرجى ملء كل الحقول',
    'login.invalidSession': 'الجلسة غير صالحة. يرجى تسجيل الدخول من جديد.',
    'login.expired': 'انتهى الاشتراك منذ {days} يومًا.',
    'login.incorrect': 'بيانات الدخول غير صحيحة',
    'login.offline': 'الخادم غير متصل',
    'login.demoHint': 'تجربة: admin@networkguard.dz / admin123',
    'features.title': 'لماذا NetworkGuard؟',
    'features.subtitle': 'منصة ذكاء اصطناعي متكاملة لحماية شركتك من التهديدات السيبرانية.',
    'features.proactive.title': 'كشف استباقي',
    'features.proactive.desc': 'اكتشف التهديدات قبل أن تؤثر على شبكتك.',
    'features.alerts.title': 'تنبيهات فورية',
    'features.alerts.desc': 'رسائل، بريد، وتنبيهات هاتفية حتى لا يفوتك أي تهديد.',
    'features.ai.title': 'ذكاء اصطناعي متكيّف',
    'features.ai.desc': 'المحرك يتعلم باستمرار لمواجهة الهجمات الجديدة.',
    'features.layers.title': 'حماية متعددة الطبقات',
    'features.layers.desc': 'جدار ناري و IDS/IPS ومكافحة برمجيات خبيثة مدمجة.',
    'features.encryption.title': 'تشفير متقدم',
    'features.encryption.desc': 'بيانات مشفرة من الطرف إلى الطرف.',
    'features.reports.title': 'تقارير مفصلة',
    'features.reports.desc': 'لوحات تحكم لمتابعة أمانك بلمحة واحدة.',
    'how.title': 'كيف يعمل؟',
    'how.signup.title': 'أنشئ حسابك',
    'how.signup.desc': 'افتح حسابك خلال 30 ثانية.',
    'how.devices.title': 'اربط أجهزتك',
    'how.devices.desc': 'أضف الخوادم وأجهزة العمل وأجهزة IoT.',
    'how.protect.title': 'فعّل الحماية',
    'how.protect.desc': 'ابدأ تحليل الذكاء الاصطناعي بضغطة واحدة.',
    'how.alerts.title': 'استقبل التنبيهات',
    'how.alerts.desc': 'تلقّ الإشعارات في الوقت الحقيقي.',
    'testimonials.title': 'يثقون بنا',
    'footer.rights': '© 2025 جميع الحقوق محفوظة.',
    'footer.product': 'المنتج',
    'footer.company': 'الشركة',
    'footer.about': 'من نحن',
    'footer.blog': 'المدونة',
    'footer.contact': 'التواصل',
    'sidebar.dashboard': 'لوحة التحكم',
    'sidebar.threats': 'التهديدات',
    'sidebar.devices': 'الأجهزة',
    'sidebar.agent': 'وكيل الشبكة',
    'sidebar.reports': 'التقارير',
    'sidebar.settings': 'الإعدادات',
    'sidebar.logout': 'تسجيل الخروج',
    'dashboard.title': 'لوحة الأمان',
    'dashboard.protected': 'النظام محمي',
    'dashboard.threatsBlocked': 'التهديدات المحجوبة',
    'dashboard.monitoredDevices': 'الأجهزة المراقبة',
    'dashboard.activeAlerts': 'التنبيهات النشطة',
    'dashboard.securityScore': 'درجة الأمان',
    'dashboard.traffic': 'حركة الشبكة لحظيًا',
    'dashboard.threatTypes': 'أنواع التهديدات',
    'dashboard.recentAlerts': 'آخر التنبيهات',
    'dashboard.noAlerts': 'لا توجد تنبيهات نشطة',
    'dashboard.networkDevices': 'أجهزة الشبكة',
    'dashboard.waitingAgent': 'في انتظار بيانات الوكيل...',
    'dashboard.secure': 'آمن',
    'dashboard.caution': 'مراقبة',
    'dashboard.danger': 'خطر',
    'common.language': 'اللغة',
    'common.refresh': 'تحديث',
    'common.loading': 'جار التحميل...',
    'common.all': 'الكل',
    'common.total': 'الإجمالي',
    'common.noData': 'لا توجد بيانات',
    'level.critical': 'حرج',
    'level.warning': 'تحذير',
    'level.info': 'معلومة',
    'level.safe': 'آمن',
    'agent.title': 'وكيل الشبكة — مراقبة لحظية',
    'agent.lastUpdate': 'آخر تحديث: {time}',
    'agent.waiting': 'في انتظار البيانات...',
    'agent.autoOn': 'تلقائي مفعّل',
    'agent.autoOff': 'تلقائي متوقف',
    'agent.refreshing': 'جار التحديث...',
    'agent.backendError': 'تعذّر الاتصال بالخادم.',
    'agent.enrollTitle': 'تفعيل وكيل جديد',
    'agent.enrollHelp': 'أنشئ رمزاً، ثم شغّل NetworkGuardAgent.exe أو python agent.py والصق الرمز عند الطلب.',
    'agent.devicePlaceholder': 'اسم الجهاز (مثال: خادم المحاسبة)',
    'agent.createToken': 'إنشاء رمز تفعيل',
    'agent.creating': 'جار الإنشاء...',
    'agent.copyOnce': 'انسخ الرمز الآن (يُعرض مرة واحدة):',
    'agent.copy': 'نسخ',
    'agent.registered': 'وكلاء مسجّلون ({count})',
    'agent.events': 'أحداث مكتشفة',
    'agent.criticalThreats': 'تهديدات حرجة',
    'agent.warnings': 'تحذيرات',
    'agent.normalTraffic': 'حركة عادية',
    'agent.aiTitle': 'تحليل الذكاء الاصطناعي لحظياً',
    'agent.noThreats': 'لا توجد تهديدات. شبكتك تبدو آمنة.',
    'agent.eventsCount': '{count} حدث/أحداث مسجّلة.',
    'agent.activeThreats': 'تهديدات نشطة',
    'agent.systemHealthy': 'النظام سليم',
    'agent.recentEvents': 'أحداث حديثة',
    'agent.noAgentData': 'لم تصل بيانات من الوكيل',
    'agent.colLevel': 'المستوى',
    'agent.colType': 'النوع',
    'agent.colIp': 'IP المصدر',
    'agent.colPort': 'المنفذ',
    'agent.colPkts': 'حزمة/ث',
    'agent.colTime': 'الوقت',
    'threats.title': 'مركز التهديدات',
    'threats.subtitle': 'سجل كامل للتهديدات المكتشفة',
    'threats.loadError': 'تعذّر تحميل السجل.',
    'threats.noThreats': 'لا توجد تهديدات',
    'threats.colId': 'المعرف',
    'threats.colIp': 'IP المصدر',
    'threats.colDstIp': 'IP الوجهة',
    'threats.colType': 'نوع التهديد',
    'threats.colLevel': 'المستوى',
    'threats.colPort': 'المنفذ',
    'threats.colScore': 'النقاط',
    'threats.colDate': 'التاريخ',
    'devices.title': 'إدارة الأجهزة',
    'devices.subtitle': 'مراقبة أجهزة الشبكة لحظياً',
    'devices.connected': 'متصل',
    'devices.noAction': 'لا إجراء مطلوب',
    'devices.monitor': 'مراقبة',
    'devices.urgent': 'إجراء عاجل!',
  },
};

function interpolate(value, params = {}) {
  return Object.entries(params).reduce(
    (text, [key, replacement]) => text.replaceAll(`{${key}}`, String(replacement)),
    value
  );
}

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => localStorage.getItem(STORAGE_KEY) || 'fr');

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, language);
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  const value = useMemo(() => ({
    language,
    setLanguage,
    isRtl: language === 'ar',
    t: (key, params) => interpolate(translations[language]?.[key] || translations.fr[key] || key, params),
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const LOCALE_BY_LANG = { fr: 'fr-FR', en: 'en-US', ar: 'ar-DZ' };

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return context;
}

export function LanguageSwitcher({ fixed = false, style }) {
  const { language, setLanguage, isRtl, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const current = LANGUAGES.find((item) => item.code === language) || LANGUAGES[0];

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const wrapperStyle = {
    position: 'relative',
    font: 'inherit',
    ...(fixed ? {
      position: 'fixed',
      bottom: 24,
      right: isRtl ? 'auto' : 24,
      left: isRtl ? 24 : 'auto',
      zIndex: 9000,
    } : {}),
    ...style,
  };

  return (
    <div ref={rootRef} style={wrapperStyle}>
      <button
        type="button"
        aria-label={t('common.language')}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((value) => !value)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          height: 32,
          padding: '0 10px',
          borderRadius: 999,
          border: '1px solid rgba(148, 163, 184, 0.18)',
          background: open ? 'rgba(15, 23, 42, 0.92)' : 'rgba(15, 23, 42, 0.55)',
          color: '#cbd5e1',
          font: 'inherit',
          fontSize: 11,
          fontWeight: 500,
          letterSpacing: 0.2,
          cursor: 'pointer',
          opacity: open ? 1 : 0.72,
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          boxShadow: open ? '0 8px 24px rgba(0, 0, 0, 0.22)' : '0 2px 8px rgba(0, 0, 0, 0.08)',
          transition: 'opacity 0.2s ease, background 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease',
        }}
        onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; }}
        onMouseLeave={(e) => { if (!open) e.currentTarget.style.opacity = '0.72'; }}
      >
        <Globe size={13} style={{ opacity: 0.75 }} />
        <span>{current.code.toUpperCase()}</span>
        <ChevronDown
          size={12}
          style={{
            opacity: 0.7,
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease',
          }}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t('common.language')}
          style={{
            position: 'absolute',
            bottom: 'calc(100% + 8px)',
            right: isRtl ? 'auto' : 0,
            left: isRtl ? 0 : 'auto',
            minWidth: 148,
            padding: 6,
            borderRadius: 12,
            border: '1px solid rgba(148, 163, 184, 0.16)',
            background: 'rgba(15, 23, 42, 0.96)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.28)',
          }}
        >
          {LANGUAGES.map((item) => {
            const active = language === item.code;
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setLanguage(item.code);
                  setOpen(false);
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  border: 'none',
                  borderRadius: 8,
                  padding: '8px 10px',
                  background: active ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
                  color: active ? '#f8fafc' : '#94a3b8',
                  font: 'inherit',
                  fontSize: 12,
                  fontWeight: active ? 600 : 400,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.15s ease, color 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  if (!active) e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)';
                }}
                onMouseLeave={(e) => {
                  if (!active) e.currentTarget.style.background = 'transparent';
                }}
              >
                <span>{item.label}</span>
                {active && <Check size={14} style={{ opacity: 0.85 }} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
