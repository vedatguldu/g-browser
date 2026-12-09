using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("G-Browser Setup")]
[assembly: AssemblyDescription("G-Browser Accessible Web Browser Installer & Updater")]
[assembly: AssemblyCompany("Vedat G\u00fcld\u00fc (G-Browser)")]
[assembly: AssemblyProduct("G-Browser")]
[assembly: AssemblyCopyright("Copyright \u00a9 2026 Vedat G\u00fcld\u00fc (G-Browser)")]
[assembly: AssemblyVersion("12.22.0.0")]
[assembly: AssemblyFileVersion("12.22.0.0")]

public class InstallerLocale {
    public string Code;
    public string Bcp47;
    public string NativeName;
    public string WindowTitle;
    public string HeaderTitle;
    public string HeaderSubtitle;
    public string LanguageLabel;

    // Step indicator titles
    public string Step1Badge;
    public string Step2Badge;
    public string Step3Badge;
    public string Step4Badge;
    public string Step5Badge;
    public string StepAnnouncementFormat;

    // Navigation buttons (with & mnemonics)
    public string BackButton;
    public string NextButton;
    public string InstallButton;
    public string CancelButton;
    public string FinishButton;
    public string BrowseButton;

    // Step 1: Welcome & System Check
    public string WelcomeTitle;
    public string WelcomeIntro;
    public string SysCheckTitle;
    public string SysArchOk;
    public string SysDiskOkFormat;
    public string SysModeTitle;
    public string SysModeStandard;
    public string SysModeUpdate;
    public string SysModePortable;

    // Step 2: Browser Data Transfer (Zero-Effort Migration)
    public string MigrationTitle;
    public string MigrationSubtitle;
    public string MigrationEnableCheckbox;
    public string MigrationSourceLabel;
    public string MigrationNoSourceFound;
    public string MigrationItemsGroup;
    public string MigrationBookmarks;
    public string MigrationHistory;
    public string MigrationPasswords;
    public string MigrationShowBookmarksBar;

    // Step 3: Appearance, Layout & Privacy Studio
    public string StudioTitle;
    public string StudioSubtitle;
    public string ThemeGroupTitle;
    public string ThemeSystem;
    public string ThemeDark;
    public string ThemeLight;
    public string LayoutGroupTitle;
    public string LayoutHorizontal;
    public string LayoutMultiRow;
    public string LayoutVertical;
    public string PrivacyGroupTitle;
    public string PrivacyBalanced;
    public string PrivacyStrict;
    public string PerfSleepingTabs;

    // Step 4: Location & System Integration
    public string IntegrationTitle;
    public string IntegrationSubtitle;
    public string InstallDirLabel;
    public string FolderDialogDescription;
    public string DesktopShortcut;
    public string StartMenuShortcut;
    public string RegisterDefaultBrowser;
    public string OptimizeCacheOption;

    // Step 5: Progress & Completion
    public string ProgressTitle;
    public string LogListAccessibleName;
    public string ExtractingPackage;
    public string CopyingFilesFormat;
    public string ApplyingStudioConfig;
    public string ImportingBrowserDataFormat;
    public string OptimizingSystemCache;
    public string CreatingShortcuts;
    public string ConfiguringRegistry;
    public string CompletedStatus;
    public string CompletedDetails;
    public string LaunchAfterInstall;
    public string ErrorPrefix;
    public string CancelInstallConfirm;
    public string AppDescription;

    public override string ToString() {
        return NativeName;
    }

    public static string StripMnemonic(string text) {
        if (string.IsNullOrEmpty(text)) return "";
        return text.Replace("&", "").Replace("< ", "").Replace(" >", "").Trim();
    }
}

public static class LocalizationManager {
    public static readonly List<InstallerLocale> SupportedLocales = new List<InstallerLocale> {
        new InstallerLocale {
            Code = "tr",
            Bcp47 = "tr",
            NativeName = "T\u00fcrk\u00e7e",
            WindowTitle = "G-Browser Kurulum ve Yap\u0131land\u0131rma Sihirbaz\u0131",
            HeaderTitle = "G-Browser Kurulum Sihirbaz\u0131",
            HeaderSubtitle = "Modern, h\u0131zl\u0131, gizlilik odakl\u0131 ve tam eri\u015filebilir yeni nesil web taray\u0131c\u0131s\u0131",
            LanguageLabel = "&Dil:",
            Step1Badge = "1. Kar\u015f\u0131lama",
            Step2Badge = "2. Veri Aktar\u0131m\u0131",
            Step3Badge = "3. G\u00f6r\u00fcn\u00fcm ve Gizlilik",
            Step4Badge = "4. Konum ve Sistem",
            Step5Badge = "5. Kurulum",
            StepAnnouncementFormat = "Ad\u0131m {0} / 5: {1}",
            BackButton = "< &Geri",
            NextButton = "&\u0130leri >",
            InstallButton = "&Kurulumu Ba\u015flat",
            CancelButton = "\u0130&ptal",
            FinishButton = "&Bitir",
            BrowseButton = "G\u00f6&zat...",
            WelcomeTitle = "G-Browser Kurulum Sihirbaz\u0131na Ho\u015f Geldiniz",
            WelcomeIntro = "Bu sihirbaz, G-Browser'\u0131 bilgisayar\u0131n\u0131za en y\u00fcksek performans, g\u00fcvenlik ve eri\u015filebilirlik standartlar\u0131yla kuracak ve ki\u015fisel tercihlerinize g\u00f6re haz\u0131rlayacakt\u0131r.",
            SysCheckTitle = "Sistem \u00d6n Kontrol Raporu",
            SysArchOk = "\u2713 64-bit (x64) i\u015fletim sistemi mimarisi do\u011fruland\u0131",
            SysDiskOkFormat = "\u2713 Hedef s\u00fcr\u00fcc\u00fcde yeterli bo\u015f alan mevcut ({0} GB bo\u015f)",
            SysModeTitle = "Kurulum Modu",
            SysModeStandard = "&Standart Sistem Kurulumu (\u00d6nerilen)",
            SysModeUpdate = "&Mevcut G-Browser Kurulumunu G\u00fcncelle ve Onar (Veriler Korunur)",
            SysModePortable = "&Ta\u015f\u0131nabilir (Portable) Ba\u011f\u0131ms\u0131z Kurulum",
            MigrationTitle = "Tek T\u0131kla Otomatik Veri ve Yer \u0130mi Aktar\u0131m\u0131",
            MigrationSubtitle = "Kulland\u0131\u011f\u0131n\u0131z mevcut web taray\u0131c\u0131s\u0131ndaki yer imlerinizi, ge\u00e7mi\u015finizi ve oturum verilerinizi hi\u00e7 u\u011fra\u015fmadan do\u011frudan G-Browser'a ta\u015f\u0131yabilirsiniz.",
            MigrationEnableCheckbox = "&Se\u00e7ili kaynaktan verilerimi otomatik olarak G-Browser'a aktar",
            MigrationSourceLabel = "&Tespit Edilen Veri Kaynaklar\u0131:",
            MigrationNoSourceFound = "Sistemde aktar\u0131labilir harici profil verisi bulunamad\u0131 (Temiz kurulum yap\u0131lacak).",
            MigrationItemsGroup = "Aktar\u0131lacak Veriler",
            MigrationBookmarks = "&Yer imleri, klas\u00f6rler ve favori ba\u011flant\u0131lar",
            MigrationHistory = "Ge&zinme ge\u00e7mi\u015fi, s\u0131k kullan\u0131lanlar ve form verileri",
            MigrationPasswords = "Ka&y\u0131tl\u0131 parolalar ve otomatik doldurma anahtarlar\u0131",
            MigrationShowBookmarksBar = "Yer \u0130mleri &Ara\u00e7 \u00c7ubu\u011funu her zaman g\u00f6r\u00fcn\u00fcr yap",
            StudioTitle = "G\u00f6r\u00fcn\u00fcm, Sekme D\u00fczeni ve Gizlilik St\u00fcdyosu",
            StudioSubtitle = "G-Browser ilk a\u00e7\u0131ld\u0131\u011f\u0131nda nas\u0131l g\u00f6r\u00fcnmesini ve hangi koruma seviyesinde \u00e7al\u0131\u015fmas\u0131n\u0131 istedi\u011finizi se\u00e7in.",
            ThemeGroupTitle = "Renk ve Tema Modu",
            ThemeSystem = "&Sistem Temas\u0131yla Uyumlu (Otomatik)",
            ThemeDark = "&Koyu Profesyonel Tema (G\u00f6z Yormayan Karanl\u0131k Mod)",
            ThemeLight = "&Ayd\u0131nl\u0131k G\u00fcn I\u015f\u0131\u011f\u0131 Temas\u0131",
            LayoutGroupTitle = "Sekme ve Aray\u00fcz D\u00fczeni",
            LayoutHorizontal = "K&lasik Yatay Sekme D\u00fczeni (Standart)",
            LayoutMultiRow = "&\u00c7ok Sat\u0131rl\u0131 (Multi-Row) Geni\u015f Sekme D\u00fczeni",
            LayoutVertical = "D&ikey Sekmeler ve Kompakt \u00c7al\u0131\u015fma Alan\u0131",
            PrivacyGroupTitle = "Gizlilik, G\u00fcvenlik ve Performans Kalkan\u0131",
            PrivacyBalanced = "De&ngeli Ak\u0131ll\u0131 Koruma (\u0130zleyici Engelleyici + G\u00fcvenli DNS)",
            PrivacyStrict = "&Maksimum Gizlilik Kalkan\u0131 (S\u0131k\u0131 Koruma + Yaln\u0131zca HTTPS + Parmak \u0130zi Kalkan\u0131)",
            PerfSleepingTabs = "Ak\u0131ll\u0131 &Bellek Tasarrufu (Kullan\u0131lmayan sekmeleri uyut ve Evrensel Medya \u0130ndiriciyi a\u00e7)",
            IntegrationTitle = "Kurulum Konumu ve Sistem Entegrasyonu",
            IntegrationSubtitle = "G-Browser'\u0131n kurulaca\u011f\u0131 klas\u00f6r\u00fc ve Windows k\u0131sayol/varsay\u0131lan taray\u0131c\u0131 tercihlerini belirleyin.",
            InstallDirLabel = "&Kurulum Dizini:",
            FolderDialogDescription = "G-Browser'\u0131n kurulaca\u011f\u0131 klas\u00f6r\u00fc se\u00e7in:",
            DesktopShortcut = "&Masa\u00fcst\u00fcne G-Browser k\u0131sayolu olu\u015ftur",
            StartMenuShortcut = "&Ba\u015flat Men\u00fcs\u00fcne G-Browser k\u0131sayolu ekle",
            RegisterDefaultBrowser = "G-Browser'\u0131 &varsay\u0131lan web taray\u0131c\u0131s\u0131 olarak kaydet",
            OptimizeCacheOption = "G-Browser sistem, dil ve ba\u015flang\u0131\u00e7 &\u00f6nbelle\u011fini optimize et (\u00d6nerilen)",
            ProgressTitle = "G-Browser Kuruluyor ve Yap\u0131land\u0131r\u0131l\u0131yor",
            LogListAccessibleName = "Kurulum \u0130\u015flem G\u00fcnl\u00fc\u011f\u00fc",
            ExtractingPackage = "G-Browser uygulama paketi haz\u0131rlan\u0131yor...",
            CopyingFilesFormat = "Uygulama bile\u015fenleri kuruluyor ({0}/{1})...",
            ApplyingStudioConfig = "Se\u00e7ilen tema, sekme d\u00fczeni ve gizlilik kalkan\u0131 uygulan\u0131yor...",
            ImportingBrowserDataFormat = "Taray\u0131c\u0131 verileri ve yer imleri aktar\u0131l\u0131yor ({0} \u00f6\u011fe)...",
            OptimizingSystemCache = "Sistem ve dil \u00f6nbelle\u011fi optimize ediliyor...",
            CreatingShortcuts = "Sistem k\u0131sayollar\u0131 olu\u015fturuluyor...",
            ConfiguringRegistry = "Windows entegrasyonu ve varsay\u0131lan taray\u0131c\u0131 kay\u0131tlar\u0131 tamamlan\u0131yor...",
            CompletedStatus = "G-Browser kurulumu ve yap\u0131land\u0131rmas\u0131 ba\u015far\u0131yla tamamland\u0131!",
            CompletedDetails = "T\u00fcm bile\u015fenler, tercihleriniz ve g\u00fcvenlik kalkanlar\u0131 kullan\u0131ma haz\u0131r.",
            LaunchAfterInstall = "&Sihirbaz kapand\u0131\u011f\u0131nda G-Browser'\u0131 hemen ba\u015flat",
            ErrorPrefix = "Hata olu\u015ftu: ",
            CancelInstallConfirm = "Kurulumdan \u00e7\u0131kmak istedi\u011finizden emin misiniz?",
            AppDescription = "G-Browser - Modern, H\u0131zl\u0131 ve Eri\u015filebilir Web Taray\u0131c\u0131s\u0131"
        },
        new InstallerLocale {
            Code = "en",
            Bcp47 = "en-US",
            NativeName = "English",
            WindowTitle = "G-Browser Setup & Configuration Wizard",
            HeaderTitle = "G-Browser Setup Wizard",
            HeaderSubtitle = "Modern, fast, privacy-focused and fully accessible next-gen web browser",
            LanguageLabel = "&Language:",
            Step1Badge = "1. Welcome",
            Step2Badge = "2. Data Import",
            Step3Badge = "3. Studio & Privacy",
            Step4Badge = "4. Location & OS",
            Step5Badge = "5. Install",
            StepAnnouncementFormat = "Step {0} of 5: {1}",
            BackButton = "< &Back",
            NextButton = "&Next >",
            InstallButton = "&Install Now",
            CancelButton = "&Cancel",
            FinishButton = "&Finish",
            BrowseButton = "B&rowse...",
            WelcomeTitle = "Welcome to the G-Browser Setup Wizard",
            WelcomeIntro = "This wizard will install G-Browser on your computer with maximum performance, security, and accessibility standards, tailored to your personal preferences.",
            SysCheckTitle = "System Pre-Flight Report",
            SysArchOk = "\u2713 64-bit (x64) operating system architecture verified",
            SysDiskOkFormat = "\u2713 Sufficient disk space available on target drive ({0} GB free)",
            SysModeTitle = "Installation Mode",
            SysModeStandard = "&Standard System Installation (Recommended)",
            SysModeUpdate = "&Update & Repair Existing G-Browser Installation (Preserves Data)",
            SysModePortable = "&Portable Standalone Installation",
            MigrationTitle = "Zero-Effort Browser Data & Bookmark Transfer",
            MigrationSubtitle = "Seamlessly transfer your bookmarks, browsing history, and session data from your existing browser into G-Browser during setup.",
            MigrationEnableCheckbox = "&Automatically import my data from the selected source into G-Browser",
            MigrationSourceLabel = "&Detected Browser Profiles:",
            MigrationNoSourceFound = "No external browser profile detected (Clean installation will proceed).",
            MigrationItemsGroup = "Data to Transfer",
            MigrationBookmarks = "B&ookmarks, folders, and favorite links",
            MigrationHistory = "Browsing &history, frequent sites, and form data",
            MigrationPasswords = "Saved &logins and autofill credentials",
            MigrationShowBookmarksBar = "Always show the Bookmarks &Toolbar",
            StudioTitle = "Appearance, Tab Layout & Privacy Studio",
            StudioSubtitle = "Choose how G-Browser should look and protect your privacy from the very first launch.",
            ThemeGroupTitle = "Color & Theme Mode",
            ThemeSystem = "Follow &System Theme (Automatic)",
            ThemeDark = "&Dark Professional Theme (Eye-Friendly Dark Mode)",
            ThemeLight = "L&ight Daylight Theme",
            LayoutGroupTitle = "Tab & Interface Layout",
            LayoutHorizontal = "Classic &Horizontal Tabs (Standard)",
            LayoutMultiRow = "&Multi-Row Expanding Tabs",
            LayoutVertical = "&Vertical Tabs & Compact Workspace",
            PrivacyGroupTitle = "Privacy, Security & Performance Shield",
            PrivacyBalanced = "B&alanced Smart Protection (Tracker Blocker + Secure DNS)",
            PrivacyStrict = "Ma&ximum Privacy Shield (Strict Mode + HTTPS-Only + Fingerprinting Protection)",
            PerfSleepingTabs = "Smart Memory Sa&ver (Auto-sleep inactive tabs & enable Universal Media Downloader)",
            IntegrationTitle = "Installation Location & System Integration",
            IntegrationSubtitle = "Choose the installation folder and Windows shortcut / default browser preferences.",
            InstallDirLabel = "Installation &Directory:",
            FolderDialogDescription = "Select the destination folder for G-Browser:",
            DesktopShortcut = "Create G-Browser shortcut on &Desktop",
            StartMenuShortcut = "Add G-Browser shortcut to &Start Menu",
            RegisterDefaultBrowser = "Register G-Browser as my default &web browser",
            OptimizeCacheOption = "&Optimize G-Browser system, language, and startup cache (Recommended)",
            ProgressTitle = "Installing and Configuring G-Browser",
            LogListAccessibleName = "Installation Progress Log",
            ExtractingPackage = "Preparing G-Browser application package...",
            CopyingFilesFormat = "Installing application components ({0}/{1})...",
            ApplyingStudioConfig = "Applying selected theme, tab layout, and privacy shield...",
            ImportingBrowserDataFormat = "Transferring browser data and bookmarks ({0} items)...",
            OptimizingSystemCache = "Optimizing system and language cache...",
            CreatingShortcuts = "Creating system shortcuts...",
            ConfiguringRegistry = "Completing Windows integration and default browser registration...",
            CompletedStatus = "G-Browser installation and configuration completed successfully!",
            CompletedDetails = "All components, personal preferences, and security shields are ready to use.",
            LaunchAfterInstall = "&Launch G-Browser immediately when wizard closes",
            ErrorPrefix = "An error occurred: ",
            CancelInstallConfirm = "Are you sure you want to exit the setup wizard?",
            AppDescription = "G-Browser - Modern, Fast and Accessible Web Browser"
        },
        new InstallerLocale {
            Code = "de",
            Bcp47 = "de",
            NativeName = "Deutsch",
            WindowTitle = "G-Browser Installations- und Konfigurationsassistent",
            HeaderTitle = "G-Browser Installationsassistent",
            HeaderSubtitle = "Moderner, schneller, datenschutzorientierter und barrierefreier Webbrowser",
            LanguageLabel = "&Sprache:",
            Step1Badge = "1. Willkommen",
            Step2Badge = "2. Datenimport",
            Step3Badge = "3. Design & Schutz",
            Step4Badge = "4. Zielort & System",
            Step5Badge = "5. Installation",
            StepAnnouncementFormat = "Schritt {0} von 5: {1}",
            BackButton = "< &Zur\u00fcck",
            NextButton = "&Weiter >",
            InstallButton = "&Installieren",
            CancelButton = "&Abbrechen",
            FinishButton = "&Fertigstellen",
            BrowseButton = "&Durchsuchen...",
            WelcomeTitle = "Willkommen beim G-Browser Installationsassistenten",
            WelcomeIntro = "Dieser Assistent installiert G-Browser mit h\u00f6chster Leistung, Sicherheit und Barrierefreiheit auf Ihrem Computer.",
            SysCheckTitle = "Systempr\u00fcfbericht",
            SysArchOk = "\u2713 64-Bit (x64) Betriebssystemarchitektur best\u00e4tigt",
            SysDiskOkFormat = "\u2713 Ausreichend Speicherplatz verf\u00fcgbar ({0} GB frei)",
            SysModeTitle = "Installationsmodus",
            SysModeStandard = "&Standard-Systeminstallation (Empfohlen)",
            SysModeUpdate = "Bestehende G-Browser-Installation &aktualisieren & reparieren",
            SysModePortable = "&Portable Einzelinstallation",
            MigrationTitle = "Automatischer Browserdaten- & Lesezeichen-Import",
            MigrationSubtitle = "\u00dcbertragen Sie Ihre Lesezeichen, Chronik und Sitzungsdaten nahtlos in G-Browser.",
            MigrationEnableCheckbox = "Daten aus der ausgew\u00e4hlten Quelle &automatisch in G-Browser importieren",
            MigrationSourceLabel = "&Erkannte Browser-Profile:",
            MigrationNoSourceFound = "Kein externes Browserprofil erkannt (Neuinstallation wird durchgef\u00fchrt).",
            MigrationItemsGroup = "Zu \u00fcbertragende Daten",
            MigrationBookmarks = "&Lesezeichen, Ordner und Favoriten",
            MigrationHistory = "&Besuchschronik und Formulardaten",
            MigrationPasswords = "&Gespeicherte Zugangsdaten",
            MigrationShowBookmarksBar = "Lesezeichen-&Symbolleiste immer anzeigen",
            StudioTitle = "Darstellung, Tab-Layout & Datenschutz-Studio",
            StudioSubtitle = "W\u00e4hlen Sie das Erscheinungsbild und die Schutzstufe f\u00fcr G-Browser.",
            ThemeGroupTitle = "Farb- & Designmodus",
            ThemeSystem = "&Systemdesign folgen (Automatisch)",
            ThemeDark = "&Dunkles Profi-Design (Augenschonend)",
            ThemeLight = "&Helles Tageslicht-Design",
            LayoutGroupTitle = "Tab- & Oberfl\u00e4chen-Layout",
            LayoutHorizontal = "&Klassische horizontale Tabs (Standard)",
            LayoutMultiRow = "&Mehrzeilige (Multi-Row) Tabs",
            LayoutVertical = "&Vertikale Tabs & Kompakter Arbeitsbereich",
            PrivacyGroupTitle = "Datenschutz-, Sicherheits- & Leistungsschild",
            PrivacyBalanced = "Aus&gewogener Schutz (Tracker-Blocker + Sicheres DNS)",
            PrivacyStrict = "Ma&ximaler Datenschutz (Strenger Modus + HTTPS-Only + Fingerprinting-Schutz)",
            PerfSleepingTabs = "Intelligenter &Speichersparmodus (Inaktive Tabs schlafen legen)",
            IntegrationTitle = "Installationsort & Systemintegration",
            IntegrationSubtitle = "W\u00e4hlen Sie das Installationsverzeichnis und die Windows-Integration.",
            InstallDirLabel = "Installations&verzeichnis:",
            FolderDialogDescription = "W\u00e4hlen Sie den Installationsordner f\u00fcr G-Browser:",
            DesktopShortcut = "G-Browser-Verkn\u00fcpfung auf dem &Desktop erstellen",
            StartMenuShortcut = "G-Browser-Verkn\u00fcpfung zum &Startmen\u00fc hinzuf\u00fcgen",
            RegisterDefaultBrowser = "G-Browser als Standard-&Webbrowser registrieren",
            OptimizeCacheOption = "System-, Sprach- und Start-&Cache optimieren (Empfohlen)",
            ProgressTitle = "G-Browser wird installiert und konfiguriert",
            LogListAccessibleName = "Installationsprotokoll",
            ExtractingPackage = "Anwendungspaket wird vorbereitet...",
            CopyingFilesFormat = "Komponenten werden installiert ({0}/{1})...",
            ApplyingStudioConfig = "Design-, Layout- und Datenschutzeinstellungen werden angewendet...",
            ImportingBrowserDataFormat = "Browserdaten und Lesezeichen werden \u00fcbertragen ({0} Elemente)...",
            OptimizingSystemCache = "System- und Sprach-Cache wird optimiert...",
            CreatingShortcuts = "Verkn\u00fcpfungen werden erstellt...",
            ConfiguringRegistry = "Windows-Integration wird abgeschlossen...",
            CompletedStatus = "Die Installation von G-Browser wurde erfolgreich abgeschlossen!",
            CompletedDetails = "Alle Komponenten und Sicherheitsmodule sind einsatzbereit.",
            LaunchAfterInstall = "G-Browser nach dem Schlie\u00dfen &sofort starten",
            ErrorPrefix = "Fehler aufgetreten: ",
            CancelInstallConfirm = "M\u00f6chten Sie den Installationsassistenten wirklich beenden?",
            AppDescription = "G-Browser - Moderner, schneller und barrierefreier Webbrowser"
        },
        new InstallerLocale {
            Code = "fr",
            Bcp47 = "fr",
            NativeName = "Fran\u00e7ais",
            WindowTitle = "Assistant d'installation et de configuration de G-Browser",
            HeaderTitle = "Assistant d'installation G-Browser",
            HeaderSubtitle = "Navigateur web moderne, rapide, ax\u00e9 sur la confidentialit\u00e9 et accessible",
            LanguageLabel = "&Langue :",
            Step1Badge = "1. Accueil",
            Step2Badge = "2. Importation",
            Step3Badge = "3. Apparence",
            Step4Badge = "4. Emplacement",
            Step5Badge = "5. Installation",
            StepAnnouncementFormat = "\u00c9tape {0} sur 5 : {1}",
            BackButton = "< &Retour",
            NextButton = "&Suivant >",
            InstallButton = "&Installer",
            CancelButton = "&Annuler",
            FinishButton = "&Terminer",
            BrowseButton = "&Parcourir...",
            WelcomeTitle = "Bienvenue dans l'assistant d'installation de G-Browser",
            WelcomeIntro = "Cet assistant installera G-Browser sur votre ordinateur avec des performances, une s\u00e9curit\u00e9 et une accessibilit\u00e9 optimales.",
            SysCheckTitle = "V\u00e9rification du syst\u00e8me",
            SysArchOk = "\u2713 Architecture syst\u00e8me 64 bits (x64) v\u00e9rifi\u00e9e",
            SysDiskOkFormat = "\u2713 Espace disque suffisant disponible ({0} Go libres)",
            SysModeTitle = "Mode d'installation",
            SysModeStandard = "Installation syst\u00e8me &standard (Recommand\u00e9)",
            SysModeUpdate = "&Mettre \u00e0 jour et r\u00e9parer l'installation existante",
            SysModePortable = "Installation autonome &portable",
            MigrationTitle = "Transfert automatique des favoris et donn\u00e9es",
            MigrationSubtitle = "Transf\u00e9rez facilement vos favoris, votre historique et vos donn\u00e9es dans G-Browser.",
            MigrationEnableCheckbox = "&Importer automatiquement mes donn\u00e9es depuis la source s\u00e9lectionn\u00e9e",
            MigrationSourceLabel = "&Profils d\u00e9tect\u00e9s :",
            MigrationNoSourceFound = "Aucun profil externe d\u00e9tect\u00e9 (Installation propre).",
            MigrationItemsGroup = "Donn\u00e9es \u00e0 transf\u00e9rer",
            MigrationBookmarks = "&Favoris, marque-pages et dossiers",
            MigrationHistory = "&Historique de navigation et formulaires",
            MigrationPasswords = "I&dentifiants et mots de passe enregistr\u00e9s",
            MigrationShowBookmarksBar = "&Toujours afficher la barre personnelle",
            StudioTitle = "Studio d'apparence, d'onglets et de confidentialit\u00e9",
            StudioSubtitle = "Personnalisez l'apparence et le niveau de protection de G-Browser d\u00e8s le premier lancement.",
            ThemeGroupTitle = "Th\u00e8me et couleurs",
            ThemeSystem = "&Suivre le th\u00e8me du syst\u00e8me (Automatique)",
            ThemeDark = "Th\u00e8me s&ombre professionnel",
            ThemeLight = "Th\u00e8me &clair lumineux",
            LayoutGroupTitle = "Disposition des onglets",
            LayoutHorizontal = "Onglets &horizontaux classiques (Standard)",
            LayoutMultiRow = "Onglets &multi-lignes (Multi-Row)",
            LayoutVertical = "Onglets &verticaux et espace compact",
            PrivacyGroupTitle = "Bouclier de confidentialit\u00e9 et performance",
            PrivacyBalanced = "Protection \u00e9&quilibr\u00e9e (Bloqueur de traqueurs + DNS s\u00e9curis\u00e9)",
            PrivacyStrict = "Confidentialit\u00e9 ma&ximale (Mode strict + HTTPS uniquement + Anti-empreinte)",
            PerfSleepingTabs = "\u00c9&conomiseur de m\u00e9moire (Mise en veille des onglets inactifs)",
            IntegrationTitle = "Emplacement et int\u00e9gration Windows",
            IntegrationSubtitle = "Choisissez le dossier d'installation et les options d'int\u00e9gration syst\u00e8me.",
            InstallDirLabel = "&R\u00e9pertoire d'installation :",
            FolderDialogDescription = "S\u00e9lectionnez le dossier d'installation de G-Browser :",
            DesktopShortcut = "Cr\u00e9er un raccourci G-Browser sur le &Bureau",
            StartMenuShortcut = "Ajouter un raccourci G-Browser au menu &D\u00e9marrer",
            RegisterDefaultBrowser = "D\u00e9finir G-Browser comme &navigateur web par d\u00e9faut",
            OptimizeCacheOption = "&Optimiser le cache syst\u00e8me et linguistique (Recommand\u00e9)",
            ProgressTitle = "Installation et configuration de G-Browser",
            LogListAccessibleName = "Journal d'installation",
            ExtractingPackage = "Pr\u00e9paration du paquet d'application...",
            CopyingFilesFormat = "Installation des composants ({0}/{1})...",
            ApplyingStudioConfig = "Application du th\u00e8me, de la disposition et du bouclier...",
            ImportingBrowserDataFormat = "Transfert des favoris et donn\u00e9es ({0} \u00e9l\u00e9ments)...",
            OptimizingSystemCache = "Optimisation du cache syst\u00e8me...",
            CreatingShortcuts = "Cr\u00e9ation des raccourcis...",
            ConfiguringRegistry = "Finalisation de l'int\u00e9gration Windows...",
            CompletedStatus = "L'installation de G-Browser est termin\u00e9e avec succ\u00e8s !",
            CompletedDetails = "Tous les composants et vos pr\u00e9f\u00e9rences sont pr\u00eats.",
            LaunchAfterInstall = "&Lancer G-Browser imm\u00e9diatement",
            ErrorPrefix = "Une erreur est survenue : ",
            CancelInstallConfirm = "Voulez-vous vraiment quitter l'assistant d'installation ?",
            AppDescription = "G-Browser - Navigateur web moderne, rapide et accessible"
        },
        new InstallerLocale {
            Code = "es",
            Bcp47 = "es-ES",
            NativeName = "Espa\u00f1ol",
            WindowTitle = "Asistente de instalaci\u00f3n y configuraci\u00f3n de G-Browser",
            HeaderTitle = "Asistente de instalaci\u00f3n de G-Browser",
            HeaderSubtitle = "Navegador web moderno, r\u00e1pido, centrado en la privacidad y accesible",
            LanguageLabel = "&Idioma:",
            Step1Badge = "1. Bienvenida",
            Step2Badge = "2. Importar",
            Step3Badge = "3. Apariencia",
            Step4Badge = "4. Ubicaci\u00f3n",
            Step5Badge = "5. Instalaci\u00f3n",
            StepAnnouncementFormat = "Paso {0} de 5: {1}",
            BackButton = "< &Atr\u00e1s",
            NextButton = "&Siguiente >",
            InstallButton = "&Instalar",
            CancelButton = "&Cancelar",
            FinishButton = "&Finalizar",
            BrowseButton = "&Examinar...",
            WelcomeTitle = "Bienvenido al asistente de instalaci\u00f3n de G-Browser",
            WelcomeIntro = "Este asistente instalar\u00e1 G-Browser en su equipo con el m\u00e1ximo rendimiento, seguridad y accesibilidad.",
            SysCheckTitle = "Verificaci\u00f3n del sistema",
            SysArchOk = "\u2713 Arquitectura de sistema operativo de 64 bits (x64) verificada",
            SysDiskOkFormat = "\u2713 Espacio libre suficiente en el disco ({0} GB libres)",
            SysModeTitle = "Modo de instalaci\u00f3n",
            SysModeStandard = "Instalaci\u00f3n &est\u00e1ndar del sistema (Recomendado)",
            SysModeUpdate = "&Actualizar y reparar instalaci\u00f3n existente de G-Browser",
            SysModePortable = "Instalaci\u00f3n &port\u00e1til independiente",
            MigrationTitle = "Transferencia autom\u00e1tica de marcadores y datos",
            MigrationSubtitle = "Transfiera sus marcadores, historial y datos de sesi\u00f3n directamente a G-Browser.",
            MigrationEnableCheckbox = "&Importar autom\u00e1ticamente mis datos desde el origen seleccionado",
            MigrationSourceLabel = "&Perfiles detectados:",
            MigrationNoSourceFound = "No se detectaron perfiles externos (Instalaci\u00f3n limpia).",
            MigrationItemsGroup = "Datos a transferir",
            MigrationBookmarks = "&Marcadores, carpetas y favoritos",
            MigrationHistory = "&Historial de navegaci\u00f3n y formularios",
            MigrationPasswords = "C&redenciales y contrase\u00f1as guardadas",
            MigrationShowBookmarksBar = "Mostrar siempre la &barra de marcadores",
            StudioTitle = "Estudio de apariencia, pesta\u00f1as y privacidad",
            StudioSubtitle = "Elija c\u00f3mo debe verse G-Browser y su nivel de protecci\u00f3n desde el primer inicio.",
            ThemeGroupTitle = "Modo de color y tema",
            ThemeSystem = "&Seguir el tema del sistema (Autom\u00e1tico)",
            ThemeDark = "Tema &oscuro profesional",
            ThemeLight = "Tema &claro diurno",
            LayoutGroupTitle = "Dise\u00f1o de pesta\u00f1as",
            LayoutHorizontal = "Pesta\u00f1as &horizontales cl\u00e1sicas (Est\u00e1ndar)",
            LayoutMultiRow = "Pesta\u00f1as &multifila (Multi-Row)",
            LayoutVertical = "Pesta\u00f1as &verticales y espacio compacto",
            PrivacyGroupTitle = "Escudo de privacidad y rendimiento",
            PrivacyBalanced = "Protecci\u00f3n e&quilibrada (Bloqueador de rastreadores + DNS seguro)",
            PrivacyStrict = "Privacidad m\u00e1&xima (Modo estricto + Solo HTTPS + Antihuellas)",
            PerfSleepingTabs = "&Ahorro inteligente de memoria (Suspender pesta\u00f1as inactivas)",
            IntegrationTitle = "Ubicaci\u00f3n e integraci\u00f3n con Windows",
            IntegrationSubtitle = "Seleccione la carpeta de instalaci\u00f3n y las preferencias de acceso directo.",
            InstallDirLabel = "&Directorio de instalaci\u00f3n:",
            FolderDialogDescription = "Seleccione la carpeta de instalaci\u00f3n para G-Browser:",
            DesktopShortcut = "Crear acceso directo de G-Browser en el &Escritorio",
            StartMenuShortcut = "A\u00f1adir acceso directo al &Men\u00fa Inicio",
            RegisterDefaultBrowser = "&Registrar G-Browser como navegador predeterminado",
            OptimizeCacheOption = "&Optimizar la cach\u00e9 del sistema y de idioma (Recomendado)",
            ProgressTitle = "Instalando y configurando G-Browser",
            LogListAccessibleName = "Registro de instalaci\u00f3n",
            ExtractingPackage = "Preparando paquete de aplicaci\u00f3n...",
            CopyingFilesFormat = "Instalando componentes ({0}/{1})...",
            ApplyingStudioConfig = "Aplicando tema, dise\u00f1o y escudo de privacidad...",
            ImportingBrowserDataFormat = "Transfiriendo marcadores y datos ({0} elementos)...",
            OptimizingSystemCache = "Optimizando cach\u00e9 del sistema...",
            CreatingShortcuts = "Creando accesos directos...",
            ConfiguringRegistry = "Completando integraci\u00f3n con Windows...",
            CompletedStatus = "\u00a1La instalaci\u00f3n de G-Browser se complet\u00f3 con \u00e9xito!",
            CompletedDetails = "Todos los componentes y escudos de seguridad est\u00e1n listos.",
            LaunchAfterInstall = "&Iniciar G-Browser inmediatamente al cerrar",
            ErrorPrefix = "Ocurri\u00f3 un error: ",
            CancelInstallConfirm = "\u00bfEst\u00e1 seguro de que desea salir del asistente de instalaci\u00f3n?",
            AppDescription = "G-Browser - Navegador web moderno, r\u00e1pido y accesible"
        },
        new InstallerLocale {
            Code = "ru",
            Bcp47 = "ru",
            NativeName = "\u0420\u0443\u0441\u0441\u043a\u0438\u0439",
            WindowTitle = "\u041c\u0430\u0441\u0442\u0435\u0440 \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438 \u0438 \u043d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0438 G-Browser",
            HeaderTitle = "\u041c\u0430\u0441\u0442\u0435\u0440 \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438 G-Browser",
            HeaderSubtitle = "\u0421\u043e\u0432\u0440\u0435\u043c\u0435\u043d\u043d\u044b\u0439, \u0431\u044b\u0441\u0442\u0440\u044b\u0439, \u043f\u0440\u0438\u0432\u0430\u0442\u043d\u044b\u0439 \u0438 \u0434\u043e\u0441\u0442\u0443\u043f\u043d\u044b\u0439 \u0432\u0435\u0431-\u0431\u0440\u0430\u0443\u0437\u0435\u0440",
            LanguageLabel = "&\u042f\u0437\u044b\u043a:",
            Step1Badge = "1. \u0421\u0442\u0430\u0440\u0442",
            Step2Badge = "2. \u0418\u043c\u043f\u043e\u0440\u0442",
            Step3Badge = "3. \u0414\u0438\u0437\u0430\u0439\u043d",
            Step4Badge = "4. \u0421\u0438\u0441\u0442\u0435\u043c\u0430",
            Step5Badge = "5. \u0423\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0430",
            StepAnnouncementFormat = "\u0428\u0430\u0433 {0} \u0438\u0437 5: {1}",
            BackButton = "< &\u041d\u0430\u0437\u0430\u0434",
            NextButton = "&\u0414\u0430\u043b\u0435\u0435 >",
            InstallButton = "&\u0423\u0441\u0442\u0430\u043d\u043e\u0432\u0438\u0442\u044c",
            CancelButton = "&\u041e\u0442\u043c\u0435\u043d\u0430",
            FinishButton = "&\u0413\u043e\u0442\u043e\u0432\u043e",
            BrowseButton = "\u041e&\u0431\u0437\u043e\u0440...",
            WelcomeTitle = "\u0414\u043e\u0431\u0440\u043e \u043f\u043e\u0436\u0430\u043b\u043e\u0432\u0430\u0442\u044c \u0432 \u043c\u0430\u0441\u0442\u0435\u0440 \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438 G-Browser",
            WelcomeIntro = "\u042d\u0442\u043e\u0442 \u043c\u0430\u0441\u0442\u0435\u0440 \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u0438\u0442 G-Browser \u0441 \u043c\u0430\u043a\u0441\u0438\u043c\u0430\u043b\u044c\u043d\u043e\u0439 \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0438\u0442\u0435\u043b\u044c\u043d\u043e\u0441\u0442\u044c\u044e, \u0437\u0430\u0449\u0438\u0442\u043e\u0439 \u0438 \u0434\u043e\u0441\u0442\u0443\u043f\u043d\u043e\u0441\u0442\u044c\u044e.",
            SysCheckTitle = "\u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u0441\u0438\u0441\u0442\u0435\u043c\u044b",
            SysArchOk = "\u2713 64-\u0440\u0430\u0437\u0440\u044f\u0434\u043d\u0430\u044f (x64) \u0430\u0440\u0445\u0438\u0442\u0435\u043a\u0442\u0443\u0440\u0430 \u041e\u0421 \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u0430",
            SysDiskOkFormat = "\u2713 \u0414\u043e\u0441\u0442\u0430\u0442\u043e\u0447\u043d\u043e \u0441\u0432\u043e\u0431\u043e\u0434\u043d\u043e\u0433\u043e \u043c\u0435\u0441\u0442\u0430 \u043d\u0430 \u0434\u0438\u0441\u043a\u0435 ({0} \u0413\u0411)",
            SysModeTitle = "\u0420\u0435\u0436\u0438\u043c \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438",
            SysModeStandard = "&\u0421\u0442\u0430\u043d\u0434\u0430\u0440\u0442\u043d\u0430\u044f \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0430 (\u0420\u0435\u043a\u043e\u043c\u0435\u043d\u0434\u0443\u0435\u0442\u0441\u044f)",
            SysModeUpdate = "\u041e&\u0431\u043d\u043e\u0432\u0438\u0442\u044c \u0438 \u0432\u043e\u0441\u0441\u0442\u0430\u043d\u043e\u0432\u0438\u0442\u044c G-Browser",
            SysModePortable = "&\u041f\u043e\u0440\u0442\u0430\u0442\u0438\u0432\u043d\u0430\u044f \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0430",
            MigrationTitle = "\u0410\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u0438\u0439 \u043f\u0435\u0440\u0435\u043d\u043e\u0441 \u0437\u0430\u043a\u043b\u0430\u0434\u043e\u043a \u0438 \u0434\u0430\u043d\u043d\u044b\u0445",
            MigrationSubtitle = "\u041f\u0435\u0440\u0435\u043d\u0435\u0441\u0438\u0442\u0435 \u0437\u0430\u043a\u043b\u0430\u0434\u043a\u0438, \u0438\u0441\u0442\u043e\u0440\u0438\u044e \u0438 \u0434\u0430\u043d\u043d\u044b\u0435 \u0432 G-Browser \u043e\u0434\u043d\u0438\u043c \u043d\u0430\u0436\u0430\u0442\u0438\u0435\u043c.",
            MigrationEnableCheckbox = "&\u0410\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u0438 \u0438\u043c\u043f\u043e\u0440\u0442\u0438\u0440\u043e\u0432\u0430\u0442\u044c \u0434\u0430\u043d\u043d\u044b\u0435 \u0438\u0437 \u0432\u044b\u0431\u0440\u0430\u043d\u043d\u043e\u0433\u043e \u043f\u0440\u043e\u0444\u0438\u043b\u044f",
            MigrationSourceLabel = "&\u041e\u0431\u043d\u0430\u0440\u0443\u0436\u0435\u043d\u043d\u044b\u0435 \u043f\u0440\u043e\u0444\u0438\u043b\u0438:",
            MigrationNoSourceFound = "\u0412\u043d\u0435\u0448\u043d\u0438\u0435 \u043f\u0440\u043e\u0444\u0438\u043b\u0438 \u043d\u0435 \u043d\u0430\u0439\u0434\u0435\u043d\u044b (\u0427\u0438\u0441\u0442\u0430\u044f \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0430).",
            MigrationItemsGroup = "\u0414\u0430\u043d\u043d\u044b\u0435 \u0434\u043b\u044f \u043f\u0435\u0440\u0435\u043d\u043e\u0441\u0430",
            MigrationBookmarks = "&\u0417\u0430\u043a\u043b\u0430\u0434\u043a\u0438, \u043f\u0430\u043f\u043a\u0438 \u0438 \u0438\u0437\u0431\u0440\u0430\u043d\u043d\u043e\u0435",
            MigrationHistory = "&\u0416\u0443\u0440\u043d\u0430\u043b \u043f\u043e\u0441\u0435\u0449\u0435\u043d\u0438\u0439 \u0438 \u0434\u0430\u043d\u043d\u044b\u0435 \u0444\u043e\u0440\u043c",
            MigrationPasswords = "\u0421\u043e&\u0445\u0440\u0430\u043d\u0435\u043d\u043d\u044b\u0435 \u043f\u0430\u0440\u043e\u043b\u0438",
            MigrationShowBookmarksBar = "\u0412\u0441\u0435\u0433\u0434\u0430 \u043f\u043e\u043a\u0430\u0437\u044b\u0432\u0430\u0442\u044c &\u043f\u0430\u043d\u0435\u043b\u044c \u0437\u0430\u043a\u043b\u0430\u0434\u043e\u043a",
            StudioTitle = "\u0421\u0442\u0443\u0434\u0438\u044f \u0432\u043d\u0435\u0448\u043d\u0435\u0433\u043e \u0432\u0438\u0434\u0430 \u0438 \u043f\u0440\u0438\u0432\u0430\u0442\u043d\u043e\u0441\u0442\u0438",
            StudioSubtitle = "\u0412\u044b\u0431\u0435\u0440\u0438\u0442\u0435 \u0442\u0435\u043c\u0443, \u0440\u0430\u0441\u043f\u043e\u043b\u043e\u0436\u0435\u043d\u0438\u0435 \u0432\u043a\u043b\u0430\u0434\u043e\u043a \u0438 \u0443\u0440\u043e\u0432\u0435\u043d\u044c \u0437\u0430\u0449\u0438\u0442\u044b.",
            ThemeGroupTitle = "\u0426\u0432\u0435\u0442\u043e\u0432\u0430\u044f \u0442\u0435\u043c\u0430",
            ThemeSystem = "&\u0421\u0438\u0441\u0442\u0435\u043c\u043d\u0430\u044f \u0442\u0435\u043c\u0430 (\u0410\u0432\u0442\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u0438)",
            ThemeDark = "&\u0422\u0435\u043c\u043d\u0430\u044f \u043f\u0440\u043e\u0444\u0435\u0441\u0441\u0438\u043e\u043d\u0430\u043b\u044c\u043d\u0430\u044f \u0442\u0435\u043c\u0430",
            ThemeLight = "\u0421&\u0432\u0435\u0442\u043b\u0430\u044f \u0434\u043d\u0435\u0432\u043d\u0430\u044f \u0442\u0435\u043c\u0430",
            LayoutGroupTitle = "\u0420\u0430\u0441\u043f\u043e\u043b\u043e\u0436\u0435\u043d\u0438\u0435 \u0432\u043a\u043b\u0430\u0434\u043e\u043a",
            LayoutHorizontal = "&\u041a\u043b\u0430\u0441\u0441\u0438\u0447\u0435\u0441\u043a\u0438\u0435 \u0433\u043e\u0440\u0438\u0437\u043e\u043d\u0442\u0430\u043b\u044c\u043d\u044b\u0435 \u0432\u043a\u043b\u0430\u0434\u043a\u0438",
            LayoutMultiRow = "&\u041c\u043d\u043e\u0433\u043e\u0441\u0442\u0440\u043e\u0447\u043d\u044b\u0435 \u0432\u043a\u043b\u0430\u0434\u043a\u0438 (Multi-Row)",
            LayoutVertical = "\u0412&\u0435\u0440\u0442\u0438\u043a\u0430\u043b\u044c\u043d\u044b\u0435 \u0432\u043a\u043b\u0430\u0434\u043a\u0438",
            PrivacyGroupTitle = "\u0429\u0438\u0442 \u043f\u0440\u0438\u0432\u0430\u0442\u043d\u043e\u0441\u0442\u0438 \u0438 \u0441\u043a\u043e\u0440\u043e\u0441\u0442\u0438",
            PrivacyBalanced = "\u0421&\u0431\u0430\u043b\u0430\u043d\u0441\u0438\u0440\u043e\u0432\u0430\u043d\u043d\u0430\u044f \u0437\u0430\u0449\u0438\u0442\u0430 (\u0411\u043b\u043e\u043a\u0438\u0440\u043e\u0432\u043a\u0430 \u0442\u0440\u0435\u043a\u0435\u0440\u043e\u0432 + DNS)",
            PrivacyStrict = "\u041c&\u0430\u043a\u0441\u0438\u043c\u0430\u043b\u044c\u043d\u0430\u044f \u0437\u0430\u0449\u0438\u0442\u0430 (\u0421\u0442\u0440\u043e\u0433\u0438\u0439 \u0440\u0435\u0436\u0438\u043c + \u0422\u043e\u043b\u044c\u043a\u043e HTTPS)",
            PerfSleepingTabs = "&\u0423\u043c\u043d\u0430\u044f \u044d\u043a\u043e\u043d\u043e\u043c\u0438\u044f \u043f\u0430\u043c\u044f\u0442\u0438 (\u0421\u043f\u044f\u0449\u0438\u0435 \u0432\u043a\u043b\u0430\u0434\u043a\u0438)",
            IntegrationTitle = "\u041f\u0430\u043f\u043a\u0430 \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438 \u0438 \u0438\u043d\u0442\u0435\u0433\u0440\u0430\u0446\u0438\u044f",
            IntegrationSubtitle = "\u0412\u044b\u0431\u0435\u0440\u0438\u0442\u0435 \u043f\u0430\u043f\u043a\u0443 \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438 \u0438 \u043f\u0430\u0440\u0430\u043c\u0435\u0442\u0440\u044b \u044f\u0440\u043b\u044b\u043a\u043e\u0432 Windows.",
            InstallDirLabel = "&\u041f\u0430\u043f\u043a\u0430 \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438:",
            FolderDialogDescription = "\u0412\u044b\u0431\u0435\u0440\u0438\u0442\u0435 \u043f\u0430\u043f\u043a\u0443 \u0434\u043b\u044f \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438 G-Browser:",
            DesktopShortcut = "\u0421\u043e\u0437\u0434\u0430\u0442\u044c \u044f\u0440\u043b\u044b\u043a G-Browser \u043d\u0430 &\u0440\u0430\u0431\u043e\u0447\u0435\u043c \u0441\u0442\u043e\u043b\u0435",
            StartMenuShortcut = "\u0414\u043e\u0431\u0430\u0432\u0438\u0442\u044c \u044f\u0440\u043b\u044b\u043a \u0432 \u043c\u0435\u043d\u044e \u00ab&\u041f\u0443\u0441\u043a\u00bb",
            RegisterDefaultBrowser = "&\u0421\u0434\u0435\u043b\u0430\u0442\u044c G-Browser \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u043e\u043c \u043f\u043e \u0443\u043c\u043e\u043b\u0447\u0430\u043d\u0438\u044e",
            OptimizeCacheOption = "&\u041e\u043f\u0442\u0438\u043c\u0438\u0437\u0438\u0440\u043e\u0432\u0430\u0442\u044c \u0441\u0438\u0441\u0442\u0435\u043c\u043d\u044b\u0439 \u0438 \u044f\u0437\u044b\u043a\u043e\u0432\u043e\u0439 \u043a\u044d\u0448 (\u0420\u0435\u043a\u043e\u043c\u0435\u043d\u0434\u0443\u0435\u0442\u0441\u044f)",
            ProgressTitle = "\u0423\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0430 \u0438 \u043d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0430 G-Browser",
            LogListAccessibleName = "\u0416\u0443\u0440\u043d\u0430\u043b \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438",
            ExtractingPackage = "\u0420\u0430\u0441\u043f\u0430\u043a\u043e\u0432\u043a\u0430 \u043f\u0430\u043a\u0435\u0442\u0430 \u043f\u0440\u0438\u043b\u043e\u0436\u0435\u043d\u0438\u044f...",
            CopyingFilesFormat = "\u041a\u043e\u043f\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u0435 \u0444\u0430\u0439\u043b\u043e\u0432 ({0}/{1})...",
            ApplyingStudioConfig = "\u041f\u0440\u0438\u043c\u0435\u043d\u0435\u043d\u0438\u0435 \u043d\u0430\u0441\u0442\u0440\u043e\u0435\u043a \u0442\u0435\u043c\u044b \u0438 \u0437\u0430\u0449\u0438\u0442\u044b...",
            ImportingBrowserDataFormat = "\u041f\u0435\u0440\u0435\u043d\u043e\u0441 \u0437\u0430\u043a\u043b\u0430\u0434\u043e\u043a \u0438 \u0434\u0430\u043d\u043d\u044b\u0445 ({0})...",
            OptimizingSystemCache = "\u041e\u043f\u0442\u0438\u043c\u0438\u0437\u0430\u0446\u0438\u044f \u0441\u0438\u0441\u0442\u0435\u043c\u043d\u043e\u0433\u043e \u043a\u044d\u0448\u0430...",
            CreatingShortcuts = "\u0421\u043e\u0437\u0434\u0430\u043d\u0438\u0435 \u044f\u0440\u043b\u044b\u043a\u043e\u0432...",
            ConfiguringRegistry = "\u041d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0430 \u0440\u0435\u0435\u0441\u0442\u0440\u0430 Windows...",
            CompletedStatus = "\u0423\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0430 G-Browser \u0443\u0441\u043f\u0435\u0448\u043d\u043e \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043d\u0430!",
            CompletedDetails = "\u0412\u0441\u0435 \u043a\u043e\u043c\u043f\u043e\u043d\u0435\u043d\u0442\u044b \u0438 \u043d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0438 \u0433\u043e\u0442\u043e\u0432\u044b \u043a \u0440\u0430\u0431\u043e\u0442\u0435.",
            LaunchAfterInstall = "&\u0417\u0430\u043f\u0443\u0441\u0442\u0438\u0442\u044c G-Browser \u0441\u0440\u0430\u0437\u0443 \u043f\u043e\u0441\u043b\u0435 \u0432\u044b\u0445\u043e\u0434\u0430",
            ErrorPrefix = "\u041f\u0440\u043e\u0438\u0437\u043e\u0448\u043b\u0430 \u043e\u0448\u0438\u0431\u043a\u0430: ",
            CancelInstallConfirm = "\u0412\u044b \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0442\u0435\u043b\u044c\u043d\u043e \u0445\u043e\u0442\u0438\u0442\u0435 \u0432\u044b\u0439\u0442\u0438 \u0438\u0437 \u043c\u0430\u0441\u0442\u0435\u0440\u0430 \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u043a\u0438?",
            AppDescription = "G-Browser - \u0421\u043e\u0432\u0440\u0435\u043c\u0435\u043d\u043d\u044b\u0439, \u0431\u044b\u0441\u0442\u0440\u044b\u0439 \u0438 \u0434\u043e\u0441\u0442\u0443\u043f\u043d\u044b\u0439 \u0432\u0435\u0431-\u0431\u0440\u0430\u0443\u0437\u0435\u0440"
        },
        new InstallerLocale {
            Code = "ar",
            Bcp47 = "ar",
            NativeName = "\u0627\u0644\u0639\u0631\u0628\u064a\u0629",
            WindowTitle = "\u0645\u0639\u0627\u0644\u062c \u062a\u062b\u0628\u064a\u062a \u0648\u0625\u0639\u062f\u0627\u062f G-Browser",
            HeaderTitle = "\u0645\u0639\u0627\u0644\u062c \u062a\u062b\u0628\u064a\u062a G-Browser",
            HeaderSubtitle = "\u0645\u062a\u0635\u0641\u062d \u0648\u064a\u0628 \u062d\u062f\u064a\u062b \u0648\u0633\u0631\u064a\u0639 \u0648\u064a\u0631\u0643\u0632 \u0639\u0644\u0649 \u0627\u0644\u062e\u0635\u0648\u0635\u064a\u0629 \u0648\u0633\u0647\u0648\u0644\u0629 \u0627\u0644\u0648\u0635\u0648\u0644",
            LanguageLabel = "&\u0627\u0644\u0644\u063a\u0629:",
            Step1Badge = "1. \u062a\u0631\u062d\u064a\u0628",
            Step2Badge = "2. \u0646\u0642\u0644 \u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a",
            Step3Badge = "3. \u0627\u0644\u0645\u0638\u0647\u0631",
            Step4Badge = "4. \u0627\u0644\u0645\u0648\u0642\u0639",
            Step5Badge = "5. \u0627\u0644\u062a\u062b\u0628\u064a\u062a",
            StepAnnouncementFormat = "\u0627\u0644\u062e\u0637\u0648\u0629 {0} \u0645\u0646 5: {1}",
            BackButton = "< &\u0627\u0644\u0633\u0627\u0628\u0642",
            NextButton = "&\u0627\u0644\u062a\u0627\u0644\u064a >",
            InstallButton = "&\u0628\u062f\u0621 \u0627\u0644\u062a\u062b\u0628\u064a\u062a",
            CancelButton = "&\u0625\u0644\u063a\u0627\u0621",
            FinishButton = "&\u0625\u0646\u0647\u0627\u0621",
            BrowseButton = "\u0627\u0633\u062a&\u0639\u0631\u0627\u0636...",
            WelcomeTitle = "\u0645\u0631\u062d\u0628\u0627\u064b \u0628\u0643 \u0641\u064a \u0645\u0639\u0627\u0644\u062c \u062a\u062b\u0628\u064a\u062a G-Browser",
            WelcomeIntro = "\u0633\u064a\u0642\u0648\u0645 \u0647\u0630\u0627 \u0627\u0644\u0645\u0639\u0627\u0644\u062c \u0628\u062a\u062b\u0628\u064a\u062a G-Browser \u0628\u0623\u0639\u0644\u0649 \u0645\u0639\u0627\u064a\u064a\u0631 \u0627\u0644\u0623\u062f\u0627\u0621 \u0648\u0627\u0644\u0623\u0645\u0627\u0646 \u0648\u0633\u0647\u0648\u0644\u0629 \u0627\u0644\u0648\u0635\u0648\u0644.",
            SysCheckTitle = "\u0641\u062d\u0635 \u0627\u0644\u0646\u0638\u0627\u0645",
            SysArchOk = "\u2713 \u062a\u0645 \u0627\u0644\u062a\u062d\u0642\u0642 \u0645\u0646 \u0628\u0646\u064a\u0629 \u0627\u0644\u0646\u0638\u0627\u0645 64-\u0628\u062a (x64)",
            SysDiskOkFormat = "\u2713 \u0645\u0633\u0627\u062d\u0629 \u0627\u0644\u0642\u0631\u0635 \u0643\u0627\u0641\u064a\u0629 ({0} \u063a\u064a\u063a\u0627\u0628\u0627\u064a\u062a \u0645\u062a\u0627\u062d\u0629)",
            SysModeTitle = "\u0648\u0636\u0639 \u0627\u0644\u062a\u062b\u0628\u064a\u062a",
            SysModeStandard = "&\u062a\u062b\u0628\u064a\u062a \u0627\u0644\u0646\u0638\u0627\u0645 \u0627\u0644\u0642\u064a\u0627\u0633\u064a (\u0645\u0648\u0635\u0649 \u0628\u0647)",
            SysModeUpdate = "\u062a&\u062d\u062f\u064a\u062b \u0648\u0625\u0635\u0644\u0627\u062d G-Browser \u0627\u0644\u062d\u0627\u0644\u064a",
            SysModePortable = "\u062a\u062b\u0628\u064a\u062a &\u0645\u062d\u0645\u0648\u0644 \u0645\u0633\u062a\u0642\u0644",
            MigrationTitle = "\u0646\u0642\u0644 \u062a\u0644\u0642\u0627\u0626\u064a \u0644\u0644\u0639\u0644\u0627\u0645\u0627\u062a \u0648\u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a",
            MigrationSubtitle = "\u0627\u0646\u0642\u0644 \u0627\u0644\u0639\u0644\u0627\u0645\u0627\u062a \u0627\u0644\u0645\u0631\u062c\u0639\u064a\u0629 \u0648\u0627\u0644\u0633\u062c\u0644 \u0645\u0628\u0627\u0634\u0631\u0629 \u0625\u0644\u0649 G-Browser.",
            MigrationEnableCheckbox = "&\u0627\u0633\u062a\u064a\u0631\u0627\u062f \u0628\u064a\u0627\u0646\u0627\u062a\u064a \u062a\u0644\u0642\u0627\u0626\u064a\u0627\u064b \u0645\u0646 \u0627\u0644\u0645\u0635\u062f\u0631 \u0627\u0644\u0645\u062d\u062f\u062f",
            MigrationSourceLabel = "&\u0627\u0644\u0645\u0644\u0641\u0627\u062a \u0627\u0644\u0634\u062e\u0635\u064a\u0629 \u0627\u0644\u0645\u0643\u062a\u0634\u0641\u0629:",
            MigrationNoSourceFound = "\u0644\u0645 \u064a\u062a\u0645 \u0627\u0644\u0639\u062b\u0648\u0631 \u0639\u0644\u0649 \u0645\u0644\u0641 \u0634\u062e\u0635\u064a \u062e\u0627\u0631\u062c\u064a.",
            MigrationItemsGroup = "\u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u0645\u0631\u0627\u062f \u0646\u0642\u0644\u0647\u0627",
            MigrationBookmarks = "&\u0627\u0644\u0639\u0644\u0627\u0645\u0627\u062a \u0627\u0644\u0645\u0631\u062c\u0639\u064a\u0629 \u0648\u0627\u0644\u0645\u0641\u0636\u0644\u0629",
            MigrationHistory = "&\u0633\u062c\u0644 \u0627\u0644\u062a\u0635\u0641\u062d \u0648\u0627\u0644\u0646\u0645\u0627\u0630\u062c",
            MigrationPasswords = "&\u0643\u0644\u0645\u0627\u062a \u0627\u0644\u0645\u0631\u0648\u0631 \u0627\u0644\u0645\u062d\u0641\u0648\u0638\u0629",
            MigrationShowBookmarksBar = "\u0625&\u0638\u0647\u0627\u0631 \u0634\u0631\u064a\u0637 \u0627\u0644\u0639\u0644\u0627\u0645\u0627\u062a \u062f\u0627\u0626\u0645\u0627\u064b",
            StudioTitle = "\u0627\u0633\u062a\u0648\u062f\u064a\u0648 \u0627\u0644\u0645\u0638\u0647\u0631 \u0648\u0627\u0644\u062e\u0635\u0648\u0635\u064a\u0629",
            StudioSubtitle = "\u0627\u062e\u062a\u0631 \u0627\u0644\u0645\u0638\u0647\u0631 \u0648\u0645\u0633\u062a\u0648\u0649 \u0627\u0644\u062d\u0645\u0627\u064a\u0629 \u0644\u0640 G-Browser.",
            ThemeGroupTitle = "\u0648\u0636\u0639 \u0627\u0644\u0633\u0645\u0629 \u0648\u0627\u0644\u0623\u0644\u0648\u0627\u0646",
            ThemeSystem = "&\u0627\u062a\u0628\u0627\u0639 \u0633\u0645\u0629 \u0627\u0644\u0646\u0638\u0627\u0645 (\u062a\u0644\u0642\u0627\u0626\u064a)",
            ThemeDark = "\u0627\u0644\u0633\u0645\u0629 &\u0627\u0644\u062f\u0627\u0643\u0646\u0629 \u0627\u0644\u0627\u062d\u062a\u0631\u0627\u0641\u064a\u0629",
            ThemeLight = "\u0627\u0644\u0633\u0645\u0629 \u0627\u0644&\u0641\u0627\u062a\u062d\u0629",
            LayoutGroupTitle = "\u062a\u062e\u0637\u064a\u0637 \u0639\u0644\u0627\u0645\u0627\u062a \u0627\u0644\u062a\u0628\u0648\u064a\u0628",
            LayoutHorizontal = "\u0639\u0644\u0627\u0645\u0627\u062a \u062a\u0628\u0648\u064a\u0628 &\u0623\u0641\u0642\u064a\u0629 \u0643\u0644\u0627\u0633\u064a\u0643\u064a\u0629",
            LayoutMultiRow = "\u0639\u0644\u0627\u0645\u0627\u062a \u062a\u0628\u0648\u064a\u0628 &\u0645\u062a\u0639\u062f\u062f\u0629 \u0627\u0644\u0635\u0641\u0648\u0641",
            LayoutVertical = "\u0639\u0644\u0627\u0645\u0627\u062a \u062a\u0628\u0648\u064a\u0628 &\u0639\u0645\u0648\u062f\u064a\u0629",
            PrivacyGroupTitle = "\u062f\u0631\u0639 \u0627\u0644\u062e\u0635\u0648\u0635\u064a\u0629 \u0648\u0627\u0644\u0623\u062f\u0627\u0621",
            PrivacyBalanced = "&\u062d\u0645\u0627\u064a\u0629 \u0645\u062a\u0648\u0627\u0632\u0646\u0629 (\u062d\u0627\u0638\u0631 \u0627\u0644\u062a\u062a\u0628\u0639 + DNS \u0622\u0645\u0646)",
            PrivacyStrict = "\u0623&\u0642\u0635\u0649 \u062d\u0645\u0627\u064a\u0629 \u0644\u0644\u062e\u0635\u0648\u0635\u064a\u0629 (HTTPS \u0641\u0642\u0637 + \u0645\u0643\u0627\u0641\u062d\u0629 \u0627\u0644\u0628\u0635\u0645\u0629)",
            PerfSleepingTabs = "&\u062a\u0648\u0641\u064a\u0631 \u0627\u0644\u0630\u0627\u0643\u0631\u0629 \u0627\u0644\u0630\u0643\u064a (\u0625\u064a\u0642\u0627\u0641 \u0627\u0644\u062a\u0628\u0648\u064a\u0628\u0627\u062a \u063a\u064a\u0631 \u0627\u0644\u0646\u0634\u0637\u0629)",
            IntegrationTitle = "\u0645\u0648\u0642\u0639 \u0627\u0644\u062a\u062b\u0628\u064a\u062a \u0648\u062a\u0643\u0627\u0645\u0644 \u0627\u0644\u0646\u0638\u0627\u0645",
            IntegrationSubtitle = "\u0627\u062e\u062a\u0631 \u0645\u062c\u0644\u062f \u0627\u0644\u062a\u062b\u0628\u064a\u062a \u0648\u0625\u0639\u062f\u0627\u062f\u0627\u062a \u0627\u0644\u0627\u062e\u062a\u0635\u0627\u0631\u0627\u062a.",
            InstallDirLabel = "&\u0645\u062c\u0644\u062f \u0627\u0644\u062a\u062b\u0628\u064a\u062a:",
            FolderDialogDescription = "\u0627\u062e\u062a\u0631 \u0645\u062c\u0644\u062f \u0627\u0644\u062a\u062b\u0628\u064a\u062a \u0644\u0640 G-Browser:",
            DesktopShortcut = "&\u0625\u0646\u0634\u0627\u0621 \u0627\u062e\u062a\u0635\u0627\u0631 G-Browser \u0639\u0644\u0649 \u0633\u0637\u062d \u0627\u0644\u0645\u0643\u062a\u0628",
            StartMenuShortcut = "\u0625&\u0636\u0627\u0641\u0629 \u0627\u062e\u062a\u0635\u0627\u0631 \u0625\u0644\u0649 \u0642\u0627\u0626\u0645\u0629 \u0627\u0628\u062f\u0623",
            RegisterDefaultBrowser = "&\u062a\u0639\u064a\u064a\u0646 G-Browser \u0643\u0645\u062a\u0635\u0641\u062d \u0627\u0641\u062a\u0631\u0627\u0636\u064a",
            OptimizeCacheOption = "\u062a&\u062d\u0633\u064a\u0646 \u0630\u0627\u0643\u0631\u0629 \u0627\u0644\u062a\u062e\u0632\u064a\u0646 \u0627\u0644\u0645\u0624\u0642\u062a \u0644\u0644\u0646\u0638\u0627\u0645 \u0648\u0627\u0644\u0644\u063a\u0629",
            ProgressTitle = "\u062c\u0627\u0631\u064d \u062a\u062b\u0628\u064a\u062a \u0648\u0625\u0639\u062f\u0627\u062f G-Browser",
            LogListAccessibleName = "\u0633\u062c\u0644 \u0627\u0644\u062a\u062b\u0628\u064a\u062a",
            ExtractingPackage = "\u062c\u0627\u0631\u064d \u062a\u062c\u0647\u064a\u0632 \u062d\u0632\u0645\u0629 \u0627\u0644\u062a\u0637\u0628\u064a\u0642...",
            CopyingFilesFormat = "\u062c\u0627\u0631\u064d \u0646\u0633\u062e \u0627\u0644\u0645\u0644\u0641\u0627\u062a ({0}/{1})...",
            ApplyingStudioConfig = "\u062c\u0627\u0631\u064d \u062a\u0637\u0628\u064a\u0642 \u0625\u0639\u062f\u0627\u062f\u0627\u062a \u0627\u0644\u0645\u0638\u0647\u0631 \u0648\u0627\u0644\u062d\u0645\u0627\u064a\u0629...",
            ImportingBrowserDataFormat = "\u062c\u0627\u0631\u064d \u0646\u0642\u0644 \u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a ({0})...",
            OptimizingSystemCache = "\u062c\u0627\u0631\u064d \u062a\u062d\u0633\u064a\u0646 \u0630\u0627\u0643\u0631\u0629 \u0627\u0644\u062a\u062e\u0632\u064a\u0646 \u0627\u0644\u0645\u0624\u0642\u062a...",
            CreatingShortcuts = "\u062c\u0627\u0631\u064d \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0627\u062e\u062a\u0635\u0627\u0631\u0627\u062a...",
            ConfiguringRegistry = "\u062c\u0627\u0631\u064d \u062a\u0643\u0648\u064a\u0646 \u0625\u0639\u062f\u0627\u062f\u0627\u062a \u0627\u0644\u0646\u0638\u0627\u0645...",
            CompletedStatus = "\u0627\u0643\u062a\u0645\u0644 \u062a\u062b\u0628\u064a\u062a G-Browser \u0628\u0646\u062c\u0627\u062d!",
            CompletedDetails = "\u062c\u0645\u064a\u0639 \u0627\u0644\u0645\u0643\u0648\u0646\u0627\u062a \u062c\u0627\u0647\u0632\u0629 \u0644\u0644\u0627\u0633\u062a\u062e\u062f\u0627\u0645.",
            LaunchAfterInstall = "&\u062a\u0634\u063a\u064a\u0644 G-Browser \u0627\u0644\u0622\u0646",
            ErrorPrefix = "\u062d\u062f\u062b \u062e\u0637\u0623: ",
            CancelInstallConfirm = "\u0647\u0644 \u0623\u0646\u062a \u0645\u062a\u0623\u0643\u062f \u0645\u0646 \u0627\u0644\u062e\u0631\u0648\u062c \u0645\u0646 \u0645\u0639\u0627\u0644\u062c \u0627\u0644\u062a\u062b\u0628\u064a\u062a\u061f",
            AppDescription = "G-Browser - \u0645\u062a\u0635\u0641\u062d \u0648\u064a\u0628 \u062d\u062f\u064a\u062b \u0648\u0633\u0631\u064a\u0639 \u0648\u0633\u0647\u0644 \u0627\u0644\u0648\u0635\u0648\u0644"
        },
        new InstallerLocale {
            Code = "ja",
            Bcp47 = "ja",
            NativeName = "\u65e5\u672c\u8a9e",
            WindowTitle = "G-Browser \u30bb\u30c3\u30c8\u30a2\u30c3\u30d7\uff06\u69cb\u6210\u30a6\u30a3\u30b6\u30fc\u30c9",
            HeaderTitle = "G-Browser \u30bb\u30c3\u30c8\u30a2\u30c3\u30d7\u30a6\u30a3\u30b6\u30fc\u30c9",
            HeaderSubtitle = "\u30e2\u30c0\u30f3\u3067\u9ad8\u901f\u3001\u30d7\u30e9\u30a4\u30d0\u30b7\u30fc\u91cd\u8996\u306e\u5b8c\u5168\u30a2\u30af\u30bb\u30b7\u30d6\u30eb\u306a\u30a6\u30a7\u30d6\u30d6\u30e9\u30a6\u30b6",
            LanguageLabel = "\u8a00\u8a9e(&L):",
            Step1Badge = "1. \u3088\u3046\u3053\u305d",
            Step2Badge = "2. \u30c7\u30fc\u30bf\u79fb\u884c",
            Step3Badge = "3. \u5916\u89b3\u30fb\u4fdd\u8b77",
            Step4Badge = "4. \u5834\u6240\u30fbOS",
            Step5Badge = "5. \u30a4\u30f3\u30b9\u30c8\u30fc\u30eb",
            StepAnnouncementFormat = "\u30b9\u30c6\u30c3\u30d7 {0} / 5: {1}",
            BackButton = "< \u623b\u308b(&B)",
            NextButton = "\u6b21\u3078(&N) >",
            InstallButton = "\u30a4\u30f3\u30b9\u30c8\u30fc\u30eb\u958b\u59cb(&I)",
            CancelButton = "\u30ad\u30e3\u30f3\u30bb\u30eb(&C)",
            FinishButton = "\u5b8c\u4e86(&F)",
            BrowseButton = "\u53c2\u7167(&R)...",
            WelcomeTitle = "G-Browser \u30bb\u30c3\u30c8\u30a2\u30c3\u30d7\u30a6\u30a3\u30b6\u30fc\u30c9\u3078\u3088\u3046\u3053\u305d",
            WelcomeIntro = "\u3053\u306e\u30a6\u30a3\u30b6\u30fc\u30c9\u306f\u3001\u6700\u9ad8\u306e\u30d1\u30d5\u30a9\u30fc\u30de\u30f3\u30b9\u3001\u30bb\u30ad\u30e5\u30ea\u30c6\u30a3\u3001\u30a2\u30af\u30bb\u30b7\u30d3\u30ea\u30c6\u30a3\u3067 G-Browser \u3092\u30a4\u30f3\u30b9\u30c8\u30fc\u30eb\u3057\u307e\u3059\u3002",
            SysCheckTitle = "\u30b7\u30b9\u30c6\u30e0\u4e8b\u524d\u30c1\u30a7\u30c3\u30af",
            SysArchOk = "\u2713 64\u30d3\u30c3\u30c8 (x64) OS\u30a2\u30fc\u30ad\u30c6\u30af\u30c1\u30e3\u3092\u78ba\u8a8d",
            SysDiskOkFormat = "\u2713 \u5341\u5206\u306a\u7a7a\u304d\u5bb9\u91cf\u304c\u3042\u308a\u307e\u3059 ({0} GB \u7a7a\u304d)",
            SysModeTitle = "\u30a4\u30f3\u30b9\u30c8\u30fc\u30eb\u30e2\u30fc\u30c9",
            SysModeStandard = "\u6a19\u6e96\u30b7\u30b9\u30c6\u30e0\u30a4\u30f3\u30b9\u30c8\u30fc\u30eb(&S) (\u63a8\u5968)",
            SysModeUpdate = "\u65e2\u5b58\u306e G-Browser \u3092\u66f4\u65b0\u30fb\u4fee\u5fa9(&U)",
            SysModePortable = "\u30dd\u30fc\u30bf\u30d6\u30eb\u30a4\u30f3\u30b9\u30c8\u30fc\u30eb(&P)",
            MigrationTitle = "\u30d6\u30c3\u30af\u30de\u30fc\u30af\u3068\u30c7\u30fc\u30bf\u306e\u81ea\u52d5\u79fb\u884c",
            MigrationSubtitle = "\u65e2\u5b58\u306e\u30d6\u30e9\u30a6\u30b6\u304b\u3089\u30d6\u30c3\u30af\u30de\u30fc\u30af\u3084\u5c65\u6b74\u3092\u30ef\u30f3\u30af\u30ea\u30c3\u30af\u3067 G-Browser \u306b\u79fb\u884c\u3067\u304d\u307e\u3059\u3002",
            MigrationEnableCheckbox = "\u9078\u629e\u3057\u305f\u30d7\u30ed\u30d5\u30a1\u30a4\u30eb\u304b\u3089\u30c7\u30fc\u30bf\u3092\u81ea\u52d5\u30a4\u30f3\u30dd\u30fc\u30c8\u3059\u308b(&A)",
            MigrationSourceLabel = "\u691c\u51fa\u3055\u308c\u305f\u30d7\u30ed\u30d5\u30a1\u30a4\u30eb(&D):",
            MigrationNoSourceFound = "\u5916\u90e8\u30d7\u30ed\u30d5\u30a1\u30a4\u30eb\u306f\u898b\u3064\u304b\u308a\u307e\u305b\u3093\u3067\u3057\u305f\u3002",
            MigrationItemsGroup = "\u79fb\u884c\u3059\u308b\u30c7\u30fc\u30bf",
            MigrationBookmarks = "\u30d6\u30c3\u30af\u30de\u30fc\u30af\u3068\u304a\u6c17\u306b\u5165\u308a(&O)",
            MigrationHistory = "\u95b2\u89a7\u5c65\u6b74\u3068\u30d5\u30a9\u30fc\u30e0\u5c65\u6b74(&H)",
            MigrationPasswords = "\u4fdd\u5b58\u3055\u308c\u305f\u30ed\u30b0\u30a4\u30f3\u60c5\u5831(&L)",
            MigrationShowBookmarksBar = "\u30d6\u30c3\u30af\u30de\u30fc\u30af\u30c4\u30fc\u30eb\u30d0\u30fc\u3092\u5e38\u306b\u8868\u793a\u3059\u308b(&T)",
            StudioTitle = "\u5916\u89b3\u30fb\u30bf\u30d6\u914d\u7f6e\u30fb\u30d7\u30e9\u30a4\u30d0\u30b7\u30fc\u8a2d\u5b9a",
            StudioSubtitle = "G-Browser \u306e\u30c6\u30fc\u30de\u3068\u4fdd\u8b77\u30ec\u30d9\u30eb\u3092\u9078\u629e\u3057\u3066\u304f\u3060\u3055\u3044\u3002",
            ThemeGroupTitle = "\u30c6\u30fc\u30de\u30e2\u30fc\u30c9",
            ThemeSystem = "\u30b7\u30b9\u30c6\u30e0\u30c6\u30fc\u30de\u306b\u5408\u308f\u305b\u308b(&S) (\u81ea\u52d5)",
            ThemeDark = "\u30c0\u30fc\u30af\u30d7\u30ed\u30d5\u30a7\u30c3\u30b7\u30e7\u30ca\u30eb\u30c6\u30fc\u30de(&D)",
            ThemeLight = "\u30e9\u30a4\u30c8\u30c6\u30fc\u30de(&I)",
            LayoutGroupTitle = "\u30bf\u30d6\u306e\u30ec\u30a4\u30a2\u30a6\u30c8",
            LayoutHorizontal = "\u6a19\u6e96\u306e\u6c34\u5e73\u30bf\u30d6(&H)",
            LayoutMultiRow = "\u591a\u6bb5 (\u30de\u30eb\u30c1\u30ed\u30a6) \u30bf\u30d6(&M)",
            LayoutVertical = "\u5782\u76f4\u30bf\u30d6\uff06\u30b3\u30f3\u30d1\u30af\u30c8\u8868\u793a(&V)",
            PrivacyGroupTitle = "\u30d7\u30e9\u30a4\u30d0\u30b7\u30fc\uff06\u30d1\u30d5\u30a9\u30fc\u30de\u30f3\u30b9\u4fdd\u8b77",
            PrivacyBalanced = "\u30d0\u30e9\u30f3\u30b9\u4fdd\u8b77(&A) (\u30c8\u30e9\u30c3\u30ab\u30fc\u30d6\u30ed\u30c3\u30af + \u5b89\u5168\u306aDNS)",
            PrivacyStrict = "\u6700\u5927\u30d7\u30e9\u30a4\u30d0\u30b7\u30fc\u4fdd\u8b77(&X) (\u53b3\u683c\u30e2\u30fc\u30c9 + HTTPS\u306e\u307f)",
            PerfSleepingTabs = "\u30b9\u30de\u30fc\u30c8\u30e1\u30e2\u30ea\u7bc0\u7d04(&E) (\u975e\u30a2\u30af\u30c6\u30a3\u30d6\u30bf\u30d6\u306e\u81ea\u52d5\u30b9\u30ea\u30fc\u30d7)",
            IntegrationTitle = "\u30a4\u30f3\u30b9\u30c8\u30fc\u30eb\u5148\u3068\u30b7\u30b9\u30c6\u30e0\u7d71\u5408",
            IntegrationSubtitle = "\u30a4\u30f3\u30b9\u30c8\u30fc\u30eb\u5148\u30d5\u30a9\u30eb\u30c0\u3068\u30b7\u30e7\u30fc\u30c8\u30ab\u30c3\u30c8\u8a2d\u5b9a\u3092\u9078\u629e\u3057\u3066\u304f\u3060\u3055\u3044\u3002",
            InstallDirLabel = "\u30a4\u30f3\u30b9\u30c8\u30fc\u30eb\u5148\u30d5\u30a9\u30eb\u30c0(&D):",
            FolderDialogDescription = "G-Browser \u306e\u30a4\u30f3\u30b9\u30c8\u30fc\u30eb\u5148\u30d5\u30a9\u30eb\u30c0\u3092\u9078\u629e\u3057\u3066\u304f\u3060\u3055\u3044:",
            DesktopShortcut = "\u30c7\u30b9\u30af\u30c8\u30c3\u30d7\u306b G-Browser \u306e\u30b7\u30e7\u30fc\u30c8\u30ab\u30c3\u30c8\u3092\u4f5c\u6210(&K)",
            StartMenuShortcut = "\u30b9\u30bf\u30fc\u30c8\u30e1\u30cb\u30e5\u30fc\u306b G-Browser \u3092\u8ffd\u52a0(&S)",
            RegisterDefaultBrowser = "G-Browser \u3092\u65e2\u5b9a\u306e\u30d6\u30e9\u30a6\u30b6\u3068\u3057\u3066\u767b\u9332(&W)",
            OptimizeCacheOption = "\u30b7\u30b9\u30c6\u30e0\u3068\u8a00\u8a9e\u30ad\u30e3\u30c3\u30b7\u30e5\u3092\u6700\u9069\u5316(&O) (\u63a8\u5968)",
            ProgressTitle = "G-Browser \u3092\u30a4\u30f3\u30b9\u30c8\u30fc\u30eb\u4e2d",
            LogListAccessibleName = "\u30a4\u30f3\u30b9\u30c8\u30fc\u30eb\u30ed\u30b0",
            ExtractingPackage = "\u30d1\u30c3\u30b1\u30fc\u30b8\u3092\u5c55\u958b\u3057\u3066\u3044\u307e\u3059...",
            CopyingFilesFormat = "\u30d5\u30a1\u30a4\u30eb\u3092\u30b3\u30d4\u30fc\u4e2d ({0}/{1})...",
            ApplyingStudioConfig = "\u30c6\u30fc\u30de\u3068\u30d7\u30e9\u30a4\u30d0\u30b7\u30fc\u8a2d\u5b9a\u3092\u9069\u7528\u4e2d...",
            ImportingBrowserDataFormat = "\u30d6\u30c3\u30af\u30de\u30fc\u30af\u3068\u30c7\u30fc\u30bf\u3092\u79fb\u884c\u4e2d ({0})...",
            OptimizingSystemCache = "\u30b7\u30b9\u30c6\u30e0\u30ad\u30e3\u30c3\u30b7\u30e5\u3092\u6700\u9069\u5316\u4e2d...",
            CreatingShortcuts = "\u30b7\u30e7\u30fc\u30c8\u30ab\u30c3\u30c8\u3092\u4f5c\u6210\u4e2d...",
            ConfiguringRegistry = "Windows \u7d71\u5408\u3092\u69cb\u6210\u4e2d...",
            CompletedStatus = "G-Browser \u306e\u30a4\u30f3\u30b9\u30c8\u30fc\u30eb\u304c\u5b8c\u4e86\u3057\u307e\u3057\u305f\uff01",
            CompletedDetails = "\u3059\u3079\u3066\u306e\u6a5f\u80fd\u3068\u8a2d\u5b9a\u304c\u6e96\u5099\u5b8c\u4e86\u3057\u307e\u3057\u305f\u3002",
            LaunchAfterInstall = "\u30a6\u30a3\u30b6\u30fc\u30c9\u7d42\u4e86\u5f8c\u306b G-Browser \u3092\u8d77\u52d5\u3059\u308b(&L)",
            ErrorPrefix = "\u30a8\u30e9\u30fc\u304c\u767a\u751f\u3057\u307e\u3057\u305f: ",
            CancelInstallConfirm = "\u30bb\u30c3\u30c8\u30a2\u30c3\u30d7\u30a6\u30a3\u30b6\u30fc\u30c9\u3092\u7d42\u4e86\u3057\u3066\u3082\u3088\u308d\u3057\u3044\u3067\u3059\u304b\uff1f",
            AppDescription = "G-Browser - \u30e2\u30c0\u30f3\u3067\u9ad8\u901f\u3001\u30a2\u30af\u30bb\u30b7\u30d6\u30eb\u306a\u30a6\u30a7\u30d6\u30d6\u30e9\u30a6\u30b6"
        },
        new InstallerLocale {
            Code = "zh",
            Bcp47 = "zh-CN",
            NativeName = "\u7b80\u4f53\u4e2d\u6587",
            WindowTitle = "G-Browser \u5b89\u88c5\u4e0e\u914d\u7f6e\u5411\u5bfc",
            HeaderTitle = "G-Browser \u5b89\u88c5\u5411\u5bfc",
            HeaderSubtitle = "\u73b0\u4ee3\u3001\u5feb\u901f\u3001\u6ce8\u91cd\u9690\u79c1\u4e14\u5b8c\u5168\u65e0\u969c\u788d\u7684\u65b0\u4e00\u4ee3\u7f51\u7edc\u6d4f\u89c8\u5668",
            LanguageLabel = "\u8bed\u8a00(&L):",
            Step1Badge = "1. \u6b22\u8fce",
            Step2Badge = "2. \u6570\u636e\u8fc1\u79fb",
            Step3Badge = "3. \u5916\u89c2\u4e0e\u9690\u79c1",
            Step4Badge = "4. \u4f4d\u7f6e\u4e0e\u7cfb\u7edf",
            Step5Badge = "5. \u5b89\u88c5",
            StepAnnouncementFormat = "\u7b2c {0} \u6b65\uff08\u5171 5 \u6b65\uff09: {1}",
            BackButton = "< \u4e0a\u4e00\u6b65(&B)",
            NextButton = "\u4e0b\u4e00\u6b65(&N) >",
            InstallButton = "\u5f00\u59cb\u5b89\u88c5(&I)",
            CancelButton = "\u53d6\u6d88(&C)",
            FinishButton = "\u5b8c\u6210(&F)",
            BrowseButton = "\u6d4f\u89c8(&R)...",
            WelcomeTitle = "\u6b22\u8fce\u4f7f\u7528 G-Browser \u5b89\u88c5\u5411\u5bfc",
            WelcomeIntro = "\u672c\u5411\u5bfc\u5c06\u4ee5\u6700\u9ad8\u7684\u6027\u80fd\u3001\u5b89\u5168\u6027\u548c\u65e0\u969c\u788d\u6807\u51c6\u5728\u60a8\u7684\u8ba1\u7b97\u673a\u4e0a\u5b89\u88c5\u5e76\u914d\u7f6e G-Browser\u3002",
            SysCheckTitle = "\u7cfb\u7edf\u9884\u68c0\u62a5\u544a",
            SysArchOk = "\u2713 \u5df2\u9a8c\u8bc1 64 \u4f4d (x64) \u64cd\u4f5c\u7cfb\u7edf\u67b6\u6784",
            SysDiskOkFormat = "\u2713 \u76ee\u6807\u78c1\u76d8\u53ef\u7528\u7a7a\u95f4\u5145\u8db3 (\u53ef\u7528 {0} GB)",
            SysModeTitle = "\u5b89\u88c5\u6a21\u5f0f",
            SysModeStandard = "\u6807\u51c6\u7cfb\u7edf\u5b89\u88c5(&S) (\u63a8\u8350)",
            SysModeUpdate = "\u66f4\u65b0\u5e76\u4fee\u590d\u73b0\u6709 G-Browser \u5b89\u88c5(&U) (\u4fdd\u7559\u6570\u636e)",
            SysModePortable = "\u4fbf\u643a\u5f0f\u72ec\u7acb\u5b89\u88c5(&P)",
            MigrationTitle = "\u4e00\u952e\u81ea\u52a8\u8fc1\u79fb\u4e66\u7b7e\u4e0e\u6d4f\u89c8\u6570\u636e",
            MigrationSubtitle = "\u65e0\u9700\u7e41\u7410\u64cd\u4f5c\uff0c\u5728\u5b89\u88c5\u65f6\u5373\u53ef\u5c06\u73b0\u6709\u6d4f\u89c8\u5668\u4e2d\u7684\u4e66\u7b7e\u548c\u5386\u53f2\u8bb0\u5f55\u76f4\u63a5\u5bfc\u5165 G-Browser\u3002",
            MigrationEnableCheckbox = "\u81ea\u52a8\u4ece\u6240\u9009\u914d\u7f6e\u6587\u4ef6\u5bfc\u5165\u6211\u7684\u6570\u636e(&A)",
            MigrationSourceLabel = "\u68c0\u6d4b\u5230\u7684\u6d4f\u89c8\u5668\u914d\u7f6e(&D):",
            MigrationNoSourceFound = "\u672a\u68c0\u6d4b\u5230\u5916\u90e8\u6d4f\u89c8\u5668\u914d\u7f6e (\u5c06\u6267\u884c\u5168\u65b0\u5b89\u88c5)\u3002",
            MigrationItemsGroup = "\u8981\u8fc1\u79fb\u7684\u6570\u636e",
            MigrationBookmarks = "\u4e66\u7b7e\u3001\u6587\u4ef6\u5939\u548c\u6536\u85cf\u5939(&O)",
            MigrationHistory = "\u6d4f\u89c8\u5386\u53f2\u8bb0\u5f55\u548c\u8868\u5355\u6570\u636e(&H)",
            MigrationPasswords = "\u5df2\u4fdd\u5b58\u7684\u767b\u5f55\u51ed\u636e(&L)",
            MigrationShowBookmarksBar = "\u59cb\u7ec8\u663e\u793a\u4e66\u7b7e\u5de5\u5177\u680f(&T)",
            StudioTitle = "\u5916\u89c2\u3001\u6807\u7b7e\u9875\u5e03\u5c40\u4e0e\u9690\u79c1\u5de5\u4f5c\u5ba4",
            StudioSubtitle = "\u9009\u62e9 G-Browser \u9996\u6b21\u542f\u52a8\u65f6\u7684\u4e3b\u9898\u5916\u89c2\u548c\u9690\u79c1\u9632\u62a4\u7ea7\u522b\u3002",
            ThemeGroupTitle = "\u989c\u8272\u4e0e\u4e3b\u9898\u6a21\u5f0f",
            ThemeSystem = "\u8ddf\u968f\u7cfb\u7edf\u4e3b\u9898(&S) (\u81ea\u52a8)",
            ThemeDark = "\u4e13\u4e1a\u6df1\u8272\u4e3b\u9898(&D) (\u62a4\u773c\u6697\u9ed1\u6a21\u5f0f)",
            ThemeLight = "\u660e\u4eae\u6d45\u8272\u4e3b\u9898(&I)",
            LayoutGroupTitle = "\u6807\u7b7e\u9875\u4e0e\u754c\u9762\u5e03\u5c40",
            LayoutHorizontal = "\u7ecf\u5178\u6c34\u5e73\u6807\u7b7e\u9875(&H) (\u6807\u51c6)",
            LayoutMultiRow = "\u591a\u884c\u6269\u5c55\u6807\u7b7e\u9875(&M) (Multi-Row)",
            LayoutVertical = "\u5782\u76f4\u6807\u7b7e\u9875\u4e0e\u7d27\u51d1\u5de5\u4f5c\u533a(&V)",
            PrivacyGroupTitle = "\u9690\u79c1\u3001\u5b89\u5168\u4e0e\u6027\u80fd\u62a4\u76fe",
            PrivacyBalanced = "\u5747\u8861\u667a\u80fd\u9632\u62a4(&A) (\u8ddf\u8e2a\u62e6\u622a + \u5b89\u5168 DNS)",
            PrivacyStrict = "\u6700\u9ad8\u9690\u79c1\u62a4\u76fe(&X) (\u4e25\u683c\u6a21\u5f0f + \u4ec5 HTTPS + \u9632\u6307\u7eb9\u8ffd\u8e2a)",
            PerfSleepingTabs = "\u667a\u80fd\u5185\u5b58\u4f18\u5316(&E) (\u81ea\u52a8\u4f11\u7720\u95f2\u7f6e\u6807\u7b7e\u9875\u5e76\u542f\u7528\u5a92\u4f53\u4e0b\u8f7d\u5668)",
            IntegrationTitle = "\u5b89\u88c5\u4f4d\u7f6e\u4e0e\u7cfb\u7edf\u96c6\u6210",
            IntegrationSubtitle = "\u9009\u62e9\u5b89\u88c5\u76ee\u5f55\u4ee5\u53ca Windows \u5feb\u6377\u65b9\u5f0f\u548c\u9ed8\u8ba4\u6d4f\u89c8\u5668\u9009\u9879\u3002",
            InstallDirLabel = "\u5b89\u88c5\u76ee\u5f55(&D):",
            FolderDialogDescription = "\u8bf7\u9009\u62e9 G-Browser \u7684\u5b89\u88c5\u76ee\u5f55:",
            DesktopShortcut = "\u5728\u684c\u9762\u4e0a\u521b\u5efa G-Browser \u5feb\u6377\u65b9\u5f0f(&K)",
            StartMenuShortcut = "\u5c06 G-Browser \u6dfb\u52a0\u5230\u201c\u5f00\u59cb\u201d\u83dc\u5355(&S)",
            RegisterDefaultBrowser = "\u5c06 G-Browser \u8bbe\u4e3a\u9ed8\u8ba4\u6d4f\u89c8\u5668(&W)",
            OptimizeCacheOption = "\u4f18\u5316\u7cfb\u7edf\u548c\u8bed\u8a00\u7f13\u5b58(&O) (\u63a8\u8350)",
            ProgressTitle = "\u6b63\u5728\u5b89\u88c5\u548c\u914d\u7f6e G-Browser",
            LogListAccessibleName = "\u5b89\u88c5\u8fdb\u5ea6\u65e5\u5fd7",
            ExtractingPackage = "\u6b63\u5728\u51c6\u5907\u5e94\u7528\u5b89\u88c5\u5305...",
            CopyingFilesFormat = "\u6b63\u5728\u5b89\u88c5\u7ec4\u4ef6 ({0}/{1})...",
            ApplyingStudioConfig = "\u6b63\u5728\u5e94\u7528\u4e3b\u9898\u3001\u5e03\u5c40\u548c\u9690\u79c1\u62a4\u76fe...",
            ImportingBrowserDataFormat = "\u6b63\u5728\u8fc1\u79fb\u4e66\u7b7e\u548c\u6d4f\u89c8\u6570\u636e ({0} \u9879)...",
            OptimizingSystemCache = "\u6b63\u5728\u4f18\u5316\u7cfb\u7edf\u4e0e\u8bed\u8a00\u7f13\u5b58...",
            CreatingShortcuts = "\u6b63\u5728\u521b\u5efa\u7cfb\u7edf\u5feb\u6377\u65b9\u5f0f...",
            ConfiguringRegistry = "\u6b63\u5728\u5b8c\u6210 Windows \u7cfb\u7edf\u96c6\u6210...",
            CompletedStatus = "G-Browser \u5b89\u88c5\u4e0e\u914d\u7f6e\u5df2\u6210\u529f\u5b8c\u6210\uff01",
            CompletedDetails = "\u6240\u6709\u7ec4\u4ef6\u3001\u4e2a\u6027\u5316\u8bbe\u7f6e\u548c\u5b89\u5168\u62a4\u76fe\u5747\u5df2\u5c31\u7eea\u3002",
            LaunchAfterInstall = "\u5173\u95ed\u5411\u5bfc\u540e\u7acb\u5373\u542f\u52a8 G-Browser(&L)",
            ErrorPrefix = "\u53d1\u751f\u9519\u8bef: ",
            CancelInstallConfirm = "\u60a8\u786e\u5b9a\u8981\u9000\u51fa\u5b89\u88c5\u5411\u5bfc\u5417\uff1f",
            AppDescription = "G-Browser - \u73b0\u4ee3\u3001\u5feb\u901f\u4e14\u65e0\u969c\u788d\u7684\u7f51\u7edc\u6d4f\u89c8\u5668"
        }
    };

    public static InstallerLocale GetLocale(string code) {
        if (!string.IsNullOrEmpty(code)) {
            string normalized = code.Trim().ToLowerInvariant();
            if (normalized.Contains("-")) normalized = normalized.Split('-')[0];
            foreach (var loc in SupportedLocales) {
                if (loc.Code == normalized) return loc;
            }
        }
        return SupportedLocales[0];
    }

    public static InstallerLocale DetectInitialLocale(string[] args) {
        if (args != null) {
            foreach (var arg in args) {
                if (arg.StartsWith("/LANG=", StringComparison.OrdinalIgnoreCase) ||
                    arg.StartsWith("-lang=", StringComparison.OrdinalIgnoreCase)) {
                    string code = arg.Substring(6).Trim();
                    return GetLocale(code);
                }
            }
        }
        try {
            string osIso = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName.ToLowerInvariant();
            foreach (var loc in SupportedLocales) {
                if (loc.Code == osIso) return loc;
            }
        } catch {}
        return SupportedLocales[0];
    }
}

// ============================================================================
// SCREEN READER & WIN32 ACCESSIBILITY ANNOUNCEMENT HELPER
// ============================================================================

public static class ScreenReaderHelper {
    private const uint EVENT_OBJECT_NAMECHANGE = 0x800C;
    private const uint EVENT_OBJECT_VALUECHANGE = 0x800E;
    private const uint EVENT_OBJECT_FOCUS = 0x8005;
    private const uint WINEVENT_OUTOFCONTEXT = 0x0000;
    private const int OBJID_CLIENT = -4;

    [DllImport("user32.dll")]
    private static extern void NotifyWinEvent(uint winEvent, IntPtr hwnd, int idObject, int idChild);

    public static void NotifyLiveStatusChange(Control liveControl, string message) {
        if (liveControl == null || string.IsNullOrEmpty(message)) return;
        try {
            liveControl.Text = message;
            liveControl.AccessibleName = message;
            if (liveControl.IsHandleCreated) {
                NotifyWinEvent(EVENT_OBJECT_NAMECHANGE, liveControl.Handle, OBJID_CLIENT, 0);
                NotifyWinEvent(EVENT_OBJECT_VALUECHANGE, liveControl.Handle, OBJID_CLIENT, 0);
            }
        } catch {}
    }

    public static void NotifyFocusChanged(Control target) {
        if (target == null) return;
        try {
            if (target.IsHandleCreated) {
                NotifyWinEvent(EVENT_OBJECT_FOCUS, target.Handle, OBJID_CLIENT, 0);
            }
        } catch {}
    }
}

// ============================================================================
// DOMAIN MODELS & CLEAN ARCHITECTURE SERVICES
// ============================================================================

public enum InstallModeType {
    Standard = 0,
    UpdateOrRepair = 1,
    Portable = 2
}

public enum BrowserThemeOption {
    System = 3,
    Dark = 0,
    Light = 1
}

public enum TabLayoutOption {
    Horizontal = 0,
    MultiRow = 1,
    Vertical = 2
}

public enum PrivacyShieldOption {
    Balanced = 0,
    Strict = 1
}

public class DetectedBrowserSource {
    public string Id;
    public string DisplayName;
    public string EngineType; // "Chromium" or "Gecko"
    public string ProfilePath;
    public string BookmarksFilePath;

    public override string ToString() {
        return DisplayName;
    }
}

public class WizardOptions {
    public string TargetDir;
    public InstallModeType InstallMode = InstallModeType.Standard;
    public InstallerLocale Locale;

    // Migration
    public bool EnableMigration = false;
    public DetectedBrowserSource SelectedMigrationSource = null;
    public bool ImportBookmarks = true;
    public bool ImportHistory = true;
    public bool ImportPasswords = true;
    public bool AlwaysShowBookmarksBar = true;

    // Studio
    public BrowserThemeOption Theme = BrowserThemeOption.System;
    public TabLayoutOption TabLayout = TabLayoutOption.Horizontal;
    public PrivacyShieldOption PrivacyShield = PrivacyShieldOption.Balanced;
    public bool EnableSleepingTabsAndDownloader = true;

    // Integration
    public bool CreateDesktopShortcut = true;
    public bool CreateStartMenuShortcut = true;
    public bool RegisterAsDefaultBrowser = true;
    public bool OptimizeSystemAndLangCache = true;
    public bool LaunchAfterInstall = true;

    // Self-Update
    public bool InPlaceUpdate = false;
    public bool RelaunchAfterSilent = false;
    public int WaitPid = 0;
}

public static class SystemPreflightService {
    public static double GetAvailableFreeSpaceGb(string path) {
        try {
            string root = Path.GetPathRoot(Path.GetFullPath(path));
            if (string.IsNullOrEmpty(root)) root = "C:\\";
            DriveInfo di = new DriveInfo(root);
            if (di.IsReady) {
                return Math.Round(di.AvailableFreeSpace / (1024.0 * 1024.0 * 1024.0), 1);
            }
        } catch {}
        return 25.0;
    }

    public static bool HasExistingInstallation(string defaultDir) {
        try {
            return File.Exists(Path.Combine(defaultDir, "g-browser.exe"));
        } catch {
            return false;
        }
    }
}

public static class BrowserMigrationService {
    public static List<DetectedBrowserSource> DiscoverInstalledBrowsers() {
        var list = new List<DetectedBrowserSource>();
        string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string roamingApp = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);

        // 1. Google Chrome
        AddChromiumSourceIfPresent(list, "chrome", "Google Chrome", Path.Combine(localApp, @"Google\Chrome\User Data"));
        // 2. Microsoft Edge
        AddChromiumSourceIfPresent(list, "edge", "Microsoft Edge", Path.Combine(localApp, @"Microsoft\Edge\User Data"));
        // 3. Brave
        AddChromiumSourceIfPresent(list, "brave", "Brave", Path.Combine(localApp, @"BraveSoftware\Brave-Browser\User Data"));
        // 4. Vivaldi
        AddChromiumSourceIfPresent(list, "vivaldi", "Vivaldi", Path.Combine(localApp, @"Vivaldi\User Data"));
        // 5. Opera
        string operaPath = Path.Combine(roamingApp, @"Opera Software\Opera Stable");
        if (File.Exists(Path.Combine(operaPath, "Bookmarks"))) {
            list.Add(new DetectedBrowserSource {
                Id = "opera",
                DisplayName = "Opera",
                EngineType = "Chromium",
                ProfilePath = operaPath,
                BookmarksFilePath = Path.Combine(operaPath, "Bookmarks")
            });
        }
        // 6. Standard Mozilla Gecko Profiles
        string mozProfiles = Path.Combine(roamingApp, @"Mozilla\Firefox\Profiles");
        if (Directory.Exists(mozProfiles)) {
            foreach (string dir in Directory.GetDirectories(mozProfiles)) {
                if (File.Exists(Path.Combine(dir, "places.sqlite"))) {
                    list.Add(new DetectedBrowserSource {
                        Id = "gecko",
                        DisplayName = "Mozilla Profile (" + Path.GetFileName(dir) + ")",
                        EngineType = "Gecko",
                        ProfilePath = dir,
                        BookmarksFilePath = Path.Combine(dir, "places.sqlite")
                    });
                    break;
                }
            }
        }
        return list;
    }

    private static void AddChromiumSourceIfPresent(List<DetectedBrowserSource> list, string id, string name, string userDataDir) {
        try {
            if (!Directory.Exists(userDataDir)) return;
            string[] candidates = new string[] { "Default", "Profile 1", "Profile 2" };
            foreach (string sub in candidates) {
                string pDir = Path.Combine(userDataDir, sub);
                string bmFile = Path.Combine(pDir, "Bookmarks");
                if (File.Exists(bmFile)) {
                    string label = (sub == "Default") ? name : (name + " (" + sub + ")");
                    list.Add(new DetectedBrowserSource {
                        Id = id,
                        DisplayName = label,
                        EngineType = "Chromium",
                        ProfilePath = pDir,
                        BookmarksFilePath = bmFile
                    });
                }
            }
        } catch {}
    }

    public static int PerformMigration(WizardOptions options, string targetDir) {
        if (!options.EnableMigration || options.SelectedMigrationSource == null) return 0;
        int importedCount = 0;
        var src = options.SelectedMigrationSource;

        try {
            List<string> targetProfiles = GetActiveUserProfiles(targetDir, options.InstallMode == InstallModeType.Portable);

            if (src.EngineType == "Chromium" && options.ImportBookmarks && File.Exists(src.BookmarksFilePath)) {
                string htmlPath = Path.Combine(targetDir, "browser", "defaults", "profile", "bookmarks.html");
                string htmlContent = ConvertChromiumBookmarksToNetscapeHtml(src.BookmarksFilePath, out importedCount);
                if (!string.IsNullOrEmpty(htmlContent) && importedCount > 0) {
                    string defProfDir = Path.GetDirectoryName(htmlPath);
                    if (!Directory.Exists(defProfDir)) Directory.CreateDirectory(defProfDir);
                    File.WriteAllText(htmlPath, htmlContent, new UTF8Encoding(false));

                    foreach (string profDir in targetProfiles) {
                        string userHtml = Path.Combine(profDir, "imported-bookmarks.html");
                        File.WriteAllText(userHtml, htmlContent, new UTF8Encoding(false));
                    }
                }
            } else if (src.EngineType == "Gecko") {
                foreach (string profDir in targetProfiles) {
                    if (options.ImportBookmarks || options.ImportHistory) {
                        CopyDatabaseIfPresent(src.ProfilePath, profDir, "places.sqlite", ref importedCount);
                        CopyDatabaseIfPresent(src.ProfilePath, profDir, "favicons.sqlite", ref importedCount);
                        CopyDatabaseIfPresent(src.ProfilePath, profDir, "formhistory.sqlite", ref importedCount);
                    }
                    if (options.ImportPasswords) {
                        CopyDatabaseIfPresent(src.ProfilePath, profDir, "logins.json", ref importedCount);
                        CopyDatabaseIfPresent(src.ProfilePath, profDir, "key4.db", ref importedCount);
                    }
                }
            }
        } catch {}
        return importedCount;
    }

    private static void CopyDatabaseIfPresent(string srcDir, string dstDir, string fileName, ref int counter) {
        try {
            string s = Path.Combine(srcDir, fileName);
            string d = Path.Combine(dstDir, fileName);
            if (File.Exists(s) && !string.Equals(Path.GetFullPath(s), Path.GetFullPath(d), StringComparison.OrdinalIgnoreCase)) {
                File.Copy(s, d, true);
                counter += 25;
            }
        } catch {}
    }

    public static List<string> GetActiveUserProfiles(string targetDir, bool portable) {
        var profiles = new List<string>();
        try {
            if (portable) {
                string pDir = Path.Combine(targetDir, "portable-profile");
                if (!Directory.Exists(pDir)) Directory.CreateDirectory(pDir);
                profiles.Add(pDir);
                return profiles;
            }
            string roaming = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
            string[] roots = new string[] {
                Path.Combine(roaming, "Floorp", "Profiles"),
                Path.Combine(roaming, "G-Browser", "Profiles")
            };
            foreach (string r in roots) {
                if (Directory.Exists(r)) {
                    foreach (string d in Directory.GetDirectories(r)) {
                        if (!d.EndsWith(".old", StringComparison.OrdinalIgnoreCase)) {
                            profiles.Add(d);
                        }
                    }
                }
            }
        } catch {}
        return profiles;
    }

    private static string ConvertChromiumBookmarksToNetscapeHtml(string jsonPath, out int count) {
        count = 0;
        try {
            string rawJson = File.ReadAllText(jsonPath, Encoding.UTF8);
            var serializer = new JavaScriptSerializer();
            serializer.MaxJsonLength = 32 * 1024 * 1024;
            var rootObj = serializer.DeserializeObject(rawJson) as IDictionary<string, object>;
            if (rootObj == null || !rootObj.ContainsKey("roots")) return null;

            var roots = rootObj["roots"] as IDictionary<string, object>;
            if (roots == null) return null;

            var sb = new StringBuilder();
            sb.AppendLine("<!DOCTYPE NETSCAPE-Bookmark-file-1>");
            sb.AppendLine("<!-- Automatically imported by G-Browser Setup Wizard -->");
            sb.AppendLine("<META HTTP-EQUIV=\"Content-Type\" CONTENT=\"text/html; charset=UTF-8\">");
            sb.AppendLine("<TITLE>Bookmarks</TITLE>");
            sb.AppendLine("<H1>Bookmarks Menu</H1>");
            sb.AppendLine("<DL><p>");

            string[] rootKeys = new string[] { "bookmark_bar", "other", "synced" };
            foreach (string rk in rootKeys) {
                if (roots.ContainsKey(rk)) {
                    var folder = roots[rk] as IDictionary<string, object>;
                    if (folder != null) {
                        bool isToolbar = (rk == "bookmark_bar");
                        if (isToolbar) {
                            sb.AppendLine("    <DT><H3 PERSONAL_TOOLBAR_FOLDER=\"true\">Bookmarks Toolbar</H3>");
                            sb.AppendLine("    <DL><p>");
                            WriteChromiumNodeChildren(folder, sb, "        ", ref count);
                            sb.AppendLine("    </DL><p>");
                        } else {
                            WriteChromiumNodeChildren(folder, sb, "    ", ref count);
                        }
                    }
                }
            }

            sb.AppendLine("</DL><p>");
            return sb.ToString();
        } catch {
            return null;
        }
    }

    private static void WriteChromiumNodeChildren(IDictionary<string, object> node, StringBuilder sb, string indent, ref int count) {
        if (!node.ContainsKey("children")) return;
        var children = node["children"] as IEnumerable;
        if (children == null) return;

        foreach (object childObj in children) {
            var child = childObj as IDictionary<string, object>;
            if (child == null) continue;
            string type = child.ContainsKey("type") ? Convert.ToString(child["type"]) : "";
            string name = child.ContainsKey("name") ? HtmlEncode(Convert.ToString(child["name"])) : "Bookmark";

            if (type == "url" && child.ContainsKey("url")) {
                string url = HtmlEncode(Convert.ToString(child["url"]));
                if (!string.IsNullOrEmpty(url)) {
                    sb.AppendLine(indent + "<DT><A HREF=\"" + url + "\">" + name + "</A>");
                    count++;
                }
            } else if (type == "folder") {
                sb.AppendLine(indent + "<DT><H3>" + name + "</H3>");
                sb.AppendLine(indent + "<DL><p>");
                WriteChromiumNodeChildren(child, sb, indent + "    ", ref count);
                sb.AppendLine(indent + "</DL><p>");
            }
        }
    }

    private static string HtmlEncode(string text) {
        if (string.IsNullOrEmpty(text)) return "";
        return text.Replace("&", "&amp;").Replace("<", "&lt;").Replace(">", "&gt;").Replace("\"", "&quot;");
    }
}

public static class ProfileCacheOptimizerService {
    private const string PureBrandFtl =
        "-brand-shorter-name = G-Browser\n" +
        "-brand-short-name = G-Browser\n" +
        "-brand-shortcut-name = G-Browser\n" +
        "-brand-full-name = G-Browser\n" +
        "-brand-product-name = G-Browser\n" +
        "-vendor-short-name = G-Browser\n" +
        "trademarkInfo = G-Browser is developed by Vedat G\u00fcld\u00fc.\n";

    private const string PureBrandProperties =
        "brandShorterName=G-Browser\n" +
        "brandShortName=G-Browser\n" +
        "brandFullName=G-Browser\n" +
        "vendorShortName=G-Browser\n";

    private const string PureBrandDtd =
        "<!ENTITY brandShorterName \"G-Browser\">\n" +
        "<!ENTITY brandShortName \"G-Browser\">\n" +
        "<!ENTITY brandFullName \"G-Browser\">\n" +
        "<!ENTITY vendorShortName \"G-Browser\">\n";

    public static void OptimizeProfilesAndLangpacks() {
        string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string roamingApp = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);

        string[] roots = new string[] {
            Path.Combine(localApp, "Floorp", "Profiles"),
            Path.Combine(localApp, "G-Browser", "Profiles"),
            Path.Combine(roamingApp, "Floorp", "Profiles"),
            Path.Combine(roamingApp, "G-Browser", "Profiles")
        };

        foreach (string root in roots) {
            if (!Directory.Exists(root)) continue;
            foreach (string profDir in Directory.GetDirectories(root)) {
                try {
                    string sc = Path.Combine(profDir, "startupCache");
                    if (Directory.Exists(sc)) Directory.Delete(sc, true);
                } catch {}

                try {
                    string msLang = Path.Combine(profDir, "settings", "main", "ms-language-packs");
                    if (Directory.Exists(msLang)) Directory.Delete(msLang, true);
                } catch {}

                try {
                    string extDir = Path.Combine(profDir, "extensions");
                    if (Directory.Exists(extDir)) {
                        foreach (string xpi in Directory.GetFiles(extDir, "langpack-*.xpi")) {
                            SanitizeLangpackArchive(xpi);
                        }
                    }
                } catch {}
            }
        }
    }

    private static void SanitizeLangpackArchive(string xpiPath) {
        string tmpPath = xpiPath + ".tmp";
        try {
            if (File.Exists(tmpPath)) File.Delete(tmpPath);
            using (var zin = ZipFile.OpenRead(xpiPath))
            using (var fsOut = new FileStream(tmpPath, FileMode.Create, FileAccess.Write))
            using (var zout = new ZipArchive(fsOut, ZipArchiveMode.Create)) {
                foreach (var entry in zin.Entries) {
                    var outEntry = zout.CreateEntry(entry.FullName, CompressionLevel.Optimal);
                    using (var inStream = entry.Open())
                    using (var outStream = outEntry.Open()) {
                        string fn = entry.FullName.Replace("\\", "/");
                        if (fn.EndsWith("branding/brand.ftl")) {
                            byte[] b = Encoding.UTF8.GetBytes(PureBrandFtl);
                            outStream.Write(b, 0, b.Length);
                        } else if (fn.EndsWith("branding/brand.properties")) {
                            byte[] b = Encoding.UTF8.GetBytes(PureBrandProperties);
                            outStream.Write(b, 0, b.Length);
                        } else if (fn.EndsWith("branding/brand.dtd")) {
                            byte[] b = Encoding.UTF8.GetBytes(PureBrandDtd);
                            outStream.Write(b, 0, b.Length);
                        } else if (fn.EndsWith("browser/menubar.ftl")) {
                            using (var sr = new StreamReader(inStream, Encoding.UTF8)) {
                                string txt = sr.ReadToEnd();
                                txt = txt.Replace("{ -brand-shorter-name } hakk\u0131nda", "G-Browser Hakk\u0131nda");
                                txt = txt.Replace("{ -brand-short-name } hakk\u0131nda", "G-Browser Hakk\u0131nda");
                                txt = txt.Replace("About { -brand-shorter-name }", "About G-Browser");
                                txt = txt.Replace("{ -brand-shorter-name }", "G-Browser");
                                txt = txt.Replace("{ -brand-short-name }", "G-Browser");
                                txt = txt.Replace("{ -brand-full-name }", "G-Browser");
                                byte[] b = Encoding.UTF8.GetBytes(txt);
                                outStream.Write(b, 0, b.Length);
                            }
                        } else {
                            inStream.CopyTo(outStream);
                        }
                    }
                }
            }
            File.Delete(xpiPath);
            File.Move(tmpPath, xpiPath);
        } catch {
            try { if (File.Exists(tmpPath)) File.Delete(tmpPath); } catch {}
        }
    }
}

static class Program {
    [STAThread]
    static void Main(string[] args) {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);

        bool silent = false;
        bool inPlaceUpdate = false;
        bool relaunchAfterSilent = false;
        int waitPid = 0;
        foreach (var arg in args) {
            if (arg.Equals("/S", StringComparison.OrdinalIgnoreCase) ||
                arg.Equals("-s", StringComparison.OrdinalIgnoreCase) ||
                arg.Equals("--silent", StringComparison.OrdinalIgnoreCase)) {
                silent = true;
            } else if (arg.Equals("/UPDATE", StringComparison.OrdinalIgnoreCase) ||
                       arg.Equals("--update", StringComparison.OrdinalIgnoreCase)) {
                inPlaceUpdate = true;
            } else if (arg.Equals("--relaunch", StringComparison.OrdinalIgnoreCase) ||
                       arg.Equals("/RELAUNCH", StringComparison.OrdinalIgnoreCase)) {
                relaunchAfterSilent = true;
            } else if (arg.StartsWith("--wait-pid=", StringComparison.OrdinalIgnoreCase)) {
                int parsedPid;
                if (int.TryParse(arg.Substring("--wait-pid=".Length), out parsedPid) && parsedPid > 0) {
                    waitPid = parsedPid;
                }
            }
        }

        InstallerLocale initialLocale = LocalizationManager.DetectInitialLocale(args);

        string defaultTarget = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Programs",
            "G-Browser"
        );

        if (inPlaceUpdate) {
            try {
                using (var unKey = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\G-Browser")) {
                    if (unKey != null) {
                        var savedLoc = unKey.GetValue("InstallLocation") as string;
                        if (!string.IsNullOrWhiteSpace(savedLoc) && Directory.Exists(savedLoc)) {
                            defaultTarget = savedLoc;
                        }
                    }
                }
            } catch (Exception ex) {
                Trace.WriteLine("[G-Browser Setup] Registry InstallLocation lookup skipped: " + ex.Message);
            }
        }

        var options = new WizardOptions {
            TargetDir = defaultTarget,
            Locale = initialLocale,
            InstallMode = (inPlaceUpdate || SystemPreflightService.HasExistingInstallation(defaultTarget))
                ? InstallModeType.UpdateOrRepair
                : InstallModeType.Standard,
            InPlaceUpdate = inPlaceUpdate,
            RelaunchAfterSilent = relaunchAfterSilent,
            WaitPid = waitPid,
            EnableMigration = !inPlaceUpdate
        };

        if (silent) {
            string logDir = Path.Combine(Path.GetTempPath(), "G-Browser-Update");
            string logFile = Path.Combine(logDir, "last-update.log");
            try {
                Directory.CreateDirectory(logDir);
                File.AppendAllText(
                    logFile,
                    "[" + DateTime.UtcNow.ToString("o") + "] Starting silent " +
                    (inPlaceUpdate ? "update" : "install") + " into " + options.TargetDir + Environment.NewLine
                );
                DoInstall(options, null);
                File.AppendAllText(
                    logFile,
                    "[" + DateTime.UtcNow.ToString("o") + "] Completed successfully." + Environment.NewLine
                );
                if (options.RelaunchAfterSilent) {
                    string exePath = Path.Combine(options.TargetDir, "g-browser.exe");
                    if (File.Exists(exePath)) {
                        Process.Start(new ProcessStartInfo {
                            FileName = exePath,
                            WorkingDirectory = options.TargetDir,
                            UseShellExecute = true
                        });
                    }
                }
            } catch (Exception ex) {
                try {
                    Directory.CreateDirectory(logDir);
                    File.AppendAllText(
                        logFile,
                        "[" + DateTime.UtcNow.ToString("o") + "] ERROR: " + ex.ToString() + Environment.NewLine
                    );
                } catch {}
                Environment.ExitCode = 1;
            }
            return;
        }

        Application.Run(new InstallerWizardForm(options));
    }

    public static void DoInstall(WizardOptions options, Action<string, int> progressCallback) {
        if (options == null) throw new ArgumentNullException("options");
        InstallerLocale locale = options.Locale ?? LocalizationManager.SupportedLocales[0];
        string targetDir = options.TargetDir;

        if (options.WaitPid > 0) {
            try {
                using (var parentProc = Process.GetProcessById(options.WaitPid)) {
                    if (!parentProc.HasExited) {
                        parentProc.WaitForExit(15000);
                    }
                }
            } catch (ArgumentException) {
                // Parent browser process already exited cleanly.
            } catch (Exception ex) {
                Trace.WriteLine("[G-Browser Setup] WaitPid notice: " + ex.Message);
            }
            System.Threading.Thread.Sleep(500);
        }

        foreach (var p in Process.GetProcessesByName("g-browser")) {
            try {
                if (!p.WaitForExit(3000)) {
                    p.Kill();
                    p.WaitForExit(3000);
                }
            } catch (Exception ex) {
                Trace.WriteLine("[G-Browser Setup] g-browser process cleanup notice: " + ex.Message);
            }
        }
        foreach (var p in Process.GetProcessesByName("floorp")) {
            try {
                if (!p.WaitForExit(3000)) {
                    p.Kill();
                    p.WaitForExit(3000);
                }
            } catch (Exception ex) {
                Trace.WriteLine("[G-Browser Setup] floorp process cleanup notice: " + ex.Message);
            }
        }

        if (!Directory.Exists(targetDir)) {
            Directory.CreateDirectory(targetDir);
        }

        if (progressCallback != null) progressCallback(locale.ExtractingPackage, 8);

        var assembly = Assembly.GetExecutingAssembly();
        using (var stream = assembly.GetManifestResourceStream("app.zip")) {
            if (stream == null) {
                throw new InvalidOperationException("Embedded app.zip resource not found.");
            }
            using (var archive = new ZipArchive(stream, ZipArchiveMode.Read)) {
                int totalEntries = archive.Entries.Count;
                int count = 0;
                foreach (var entry in archive.Entries) {
                    count++;
                    string destinationPath = Path.GetFullPath(Path.Combine(targetDir, entry.FullName));
                    if (string.IsNullOrEmpty(entry.Name)) {
                        if (!Directory.Exists(destinationPath)) {
                            Directory.CreateDirectory(destinationPath);
                        }
                    } else {
                        string dir = Path.GetDirectoryName(destinationPath);
                        if (!Directory.Exists(dir)) {
                            Directory.CreateDirectory(dir);
                        }
                        for (int attempt = 0; attempt < 6; attempt++) {
                            try {
                                entry.ExtractToFile(destinationPath, true);
                                break;
                            } catch (IOException) {
                                if (attempt >= 5) throw;
                                System.Threading.Thread.Sleep(400);
                            } catch (UnauthorizedAccessException) {
                                if (attempt >= 5) throw;
                                System.Threading.Thread.Sleep(400);
                            }
                        }
                    }
                    if (progressCallback != null && count % 250 == 0) {
                        int pct = 8 + (int)((double)count / totalEntries * 57);
                        progressCallback(string.Format(locale.CopyingFilesFormat, count, totalEntries), pct);
                    }
                }
            }
        }

        // Step: Apply Studio Configuration (Locale, Theme, Tab Layout, Privacy Shield, Bookmarks Bar)
        if (progressCallback != null) progressCallback(locale.ApplyingStudioConfig, 70);
        try {
            string prefDir = Path.Combine(targetDir, "browser", "defaults", "preferences");
            if (!Directory.Exists(prefDir)) Directory.CreateDirectory(prefDir);
            string studioPrefFile = Path.Combine(prefDir, "zzz-installer-lang.js");
            string bcp = locale.Bcp47;

            if (!options.InPlaceUpdate || !File.Exists(studioPrefFile)) {
                var sb = new StringBuilder();
                sb.AppendLine("// Configured by G-Browser Setup & Studio Wizard");
                sb.AppendLine("pref(\"intl.locale.requested\", \"" + bcp + ",en-US\");");
                sb.AppendLine("pref(\"intl.accept_languages\", \"" + bcp + ", en-US, en\");");
                sb.AppendLine("pref(\"layout.css.prefers-color-scheme.content-override\", " + ((int)options.Theme) + ");");
                sb.AppendLine("pref(\"extensions.activeThemeID\", \"" +
                    (options.Theme == BrowserThemeOption.Dark ? "firefox-compact-dark@mozilla.org" :
                     options.Theme == BrowserThemeOption.Light ? "firefox-compact-light@mozilla.org" :
                     "default-theme@mozilla.org") + "\");");

                if (options.AlwaysShowBookmarksBar) {
                    sb.AppendLine("pref(\"browser.toolbars.bookmarks.visibility\", \"always\");");
                }

                if (options.TabLayout == TabLayoutOption.MultiRow) {
                    sb.AppendLine("pref(\"floorp.tabbar.style\", 1);");
                } else if (options.TabLayout == TabLayoutOption.Vertical) {
                    sb.AppendLine("pref(\"floorp.tabbar.style\", 2);");
                    sb.AppendLine("pref(\"sidebar.verticalTabs\", true);");
                } else {
                    sb.AppendLine("pref(\"floorp.tabbar.style\", 0);");
                }

                if (options.PrivacyShield == PrivacyShieldOption.Strict) {
                    sb.AppendLine("pref(\"browser.contentblocking.category\", \"strict\");");
                    sb.AppendLine("pref(\"dom.security.https_only_mode\", true);");
                    sb.AppendLine("pref(\"privacy.resistFingerprinting\", true);");
                    sb.AppendLine("pref(\"cookiebanners.service.mode\", 2);");
                } else {
                    sb.AppendLine("pref(\"browser.contentblocking.category\", \"standard\");");
                }

                if (options.EnableSleepingTabsAndDownloader) {
                    sb.AppendLine("pref(\"browser.tabs.unloadOnLowMemory\", true);");
                    sb.AppendLine("pref(\"floorp.mediadownloader.enabled\", true);");
                }

                string bookmarksHtml = Path.Combine(targetDir, "browser", "defaults", "profile", "bookmarks.html");
                if (options.EnableMigration && options.ImportBookmarks) {
                    sb.AppendLine("pref(\"browser.places.importBookmarksHTML\", true);");
                    sb.AppendLine("pref(\"browser.bookmarks.file\", \"" + bookmarksHtml.Replace("\\", "\\\\") + "\");");
                }

                File.WriteAllText(studioPrefFile, sb.ToString(), new UTF8Encoding(false));
            }

            // Sync localized menu FTL files for both en-US and tr folders
            string[] l10nFolders = new string[] {
                Path.Combine(targetDir, "browser", "localization", "en-US", "browser"),
                Path.Combine(targetDir, "browser", "localization", "tr", "browser")
            };
            string suffix = (locale.Code == "tr") ? ".tr.ftl" : ".en.ftl";
            foreach (string l10nBrowserDir in l10nFolders) {
                if (Directory.Exists(l10nBrowserDir)) {
                    string srcMenubar = Path.Combine(l10nBrowserDir, "menubar" + suffix);
                    string dstMenubar = Path.Combine(l10nBrowserDir, "menubar.ftl");
                    if (File.Exists(srcMenubar)) File.Copy(srcMenubar, dstMenubar, true);

                    string srcAppmenu = Path.Combine(l10nBrowserDir, "appmenu" + suffix);
                    string dstAppmenu = Path.Combine(l10nBrowserDir, "appmenu.ftl");
                    if (File.Exists(srcAppmenu)) File.Copy(srcAppmenu, dstAppmenu, true);
                }
            }
        } catch {}

        // Step: Browser Data & Bookmark Migration
        if (options.EnableMigration && options.SelectedMigrationSource != null) {
            int count = BrowserMigrationService.PerformMigration(options, targetDir);
            if (progressCallback != null) {
                progressCallback(string.Format(locale.ImportingBrowserDataFormat, count), 78);
            }
        }

        // Step: Optimize System & Language Cache
        if (options.OptimizeSystemAndLangCache) {
            if (progressCallback != null) progressCallback(locale.OptimizingSystemCache, 84);
            ProfileCacheOptimizerService.OptimizeProfilesAndLangpacks();
        }

        // Step: Create Shortcuts
        if (progressCallback != null) progressCallback(locale.CreatingShortcuts, 90);
        string exePath = Path.Combine(targetDir, "g-browser.exe");
        if (!File.Exists(exePath)) {
            string altPath = Path.Combine(targetDir, "floorp.exe");
            if (File.Exists(altPath)) exePath = altPath;
        }

        try {
            dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
            if (options.CreateDesktopShortcut) {
                string desktopDir = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                string desktopLnk = Path.Combine(desktopDir, "G-Browser.lnk");
                dynamic sc = shell.CreateShortcut(desktopLnk);
                sc.TargetPath = exePath;
                sc.WorkingDirectory = targetDir;
                sc.Description = locale.AppDescription;
                sc.IconLocation = exePath + ",0";
                sc.Save();
            }

            if (options.CreateStartMenuShortcut) {
                string startDir = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
                string startLnk = Path.Combine(startDir, "G-Browser.lnk");
                dynamic sc = shell.CreateShortcut(startLnk);
                sc.TargetPath = exePath;
                sc.WorkingDirectory = targetDir;
                sc.Description = locale.AppDescription;
                sc.IconLocation = exePath + ",0";
                sc.Save();
            }

            try {
                string desktopDir = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                string oldLnk = Path.Combine(desktopDir, "Floorp.lnk");
                if (File.Exists(oldLnk)) File.Delete(oldLnk);
            } catch {}
        } catch {}

        // Step: Windows Registry Integration
        if (progressCallback != null) progressCallback(locale.ConfiguringRegistry, 96);
        if (options.InstallMode != InstallModeType.Portable) {
            try {
                using (var key = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\App Paths\g-browser.exe")) {
                    if (key != null) {
                        key.SetValue("", exePath);
                        key.SetValue("Path", targetDir);
                    }
                }

                using (var progId = Registry.CurrentUser.CreateSubKey(@"Software\Classes\GBrowserHTML")) {
                    if (progId != null) {
                        progId.SetValue("", "G-Browser HTML Document");
                        using (var icon = progId.CreateSubKey("DefaultIcon")) {
                            if (icon != null) icon.SetValue("", exePath + ",0");
                        }
                        using (var cmd = progId.CreateSubKey(@"shell\open\command")) {
                            if (cmd != null) cmd.SetValue("", "\"" + exePath + "\" \"%1\"");
                        }
                    }
                }

                using (var key = Registry.CurrentUser.CreateSubKey(@"Software\Clients\StartMenuInternet\G-Browser")) {
                    if (key != null) {
                        key.SetValue("", "G-Browser");
                        using (var cmd = key.CreateSubKey(@"shell\open\command")) {
                            if (cmd != null) cmd.SetValue("", "\"" + exePath + "\"");
                        }
                        using (var icon = key.CreateSubKey("DefaultIcon")) {
                            if (icon != null) icon.SetValue("", exePath + ",0");
                        }
                        using (var cap = key.CreateSubKey("Capabilities")) {
                            if (cap != null) {
                                cap.SetValue("ApplicationDescription", locale.AppDescription);
                                cap.SetValue("ApplicationIcon", exePath + ",0");
                                cap.SetValue("ApplicationName", "G-Browser");
                                using (var fa = cap.CreateSubKey("FileAssociations")) {
                                    if (fa != null) {
                                        fa.SetValue(".htm", "GBrowserHTML");
                                        fa.SetValue(".html", "GBrowserHTML");
                                        fa.SetValue(".pdf", "GBrowserHTML");
                                    }
                                }
                                using (var ua = cap.CreateSubKey("URLAssociations")) {
                                    if (ua != null) {
                                        ua.SetValue("http", "GBrowserHTML");
                                        ua.SetValue("https", "GBrowserHTML");
                                    }
                                }
                            }
                        }
                    }
                }

                using (var regApps = Registry.CurrentUser.CreateSubKey(@"Software\RegisteredApplications")) {
                    if (regApps != null) {
                        regApps.SetValue("G-Browser", @"Software\Clients\StartMenuInternet\G-Browser\Capabilities");
                    }
                }

                if (options.RegisterAsDefaultBrowser) {
                    using (var smi = Registry.CurrentUser.CreateSubKey(@"Software\Clients\StartMenuInternet")) {
                        if (smi != null) smi.SetValue("", "G-Browser");
                    }
                }

                using (var unKey = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\G-Browser")) {
                    if (unKey != null) {
                        unKey.SetValue("DisplayName", "G-Browser");
                        unKey.SetValue("DisplayVersion", "12.22.0");
                        unKey.SetValue("Publisher", "Vedat G\u00fcld\u00fc (G-Browser)");
                        unKey.SetValue("InstallLocation", targetDir);
                        unKey.SetValue("DisplayIcon", exePath + ",0");
                        unKey.SetValue("InstallerLanguage", locale.Code);
                        string uninstallExe = Path.Combine(targetDir, "uninstall.exe");
                        unKey.SetValue("UninstallString", "\"" + uninstallExe + "\"");
                        unKey.SetValue("QuietUninstallString", "\"" + uninstallExe + "\" /S");
                        unKey.SetValue("NoModify", 1, RegistryValueKind.DWord);
                        unKey.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                        unKey.SetValue("EstimatedSize", 480000, RegistryValueKind.DWord);
                    }
                }
            } catch {}
        }

        if (progressCallback != null) progressCallback(locale.CompletedStatus, 100);
    }
}

// ============================================================================
// ULTRA-SUPERIOR 5-STEP SETUP WIZARD UI (WCAG 2.2 AA & DETERMINISTIC FOCUS)
// ============================================================================

public class InstallerWizardForm : Form {
    private WizardOptions options;
    private List<DetectedBrowserSource> detectedSources;
    private int currentStep = 0; // 0..4
    private bool isInstalling = false;
    private bool isInstalled = false;
    private int lastAnnouncedMilestone = -1;

    // Header & Step Bar
    private Panel headerPanel;
    private Label lblHeaderTitle;
    private Label lblHeaderSubtitle;
    private Label lblLang;
    private ComboBox cmbLanguage;
    private Panel stepBarPanel;
    private Label[] stepBadges = new Label[5];
    private Label lblLiveRegion;

    // Step Panels
    private Panel[] stepPanels = new Panel[5];

    // Step 1 Controls
    private Label lblWelcomeTitle;
    private Label lblWelcomeIntro;
    private GroupBox grpSysCheck;
    private Label lblSysArch;
    private Label lblSysDisk;
    private GroupBox grpInstallMode;
    private RadioButton rbModeStandard;
    private RadioButton rbModeUpdate;
    private RadioButton rbModePortable;

    // Step 2 Controls (Migration)
    private Label lblMigrationTitle;
    private Label lblMigrationSubtitle;
    private CheckBox chkEnableMigration;
    private Label lblMigrationSource;
    private ComboBox cmbMigrationSource;
    private GroupBox grpMigrationItems;
    private CheckBox chkMigBookmarks;
    private CheckBox chkMigHistory;
    private CheckBox chkMigPasswords;
    private CheckBox chkShowBookmarksBar;

    // Step 3 Controls (Studio & Privacy)
    private Label lblStudioTitle;
    private Label lblStudioSubtitle;
    private GroupBox grpTheme;
    private RadioButton rbThemeSystem;
    private RadioButton rbThemeDark;
    private RadioButton rbThemeLight;
    private GroupBox grpLayout;
    private RadioButton rbLayoutHorizontal;
    private RadioButton rbLayoutMultiRow;
    private RadioButton rbLayoutVertical;
    private GroupBox grpPrivacy;
    private RadioButton rbPrivacyBalanced;
    private RadioButton rbPrivacyStrict;
    private CheckBox chkSleepingTabs;

    // Step 4 Controls (Location & Integration)
    private Label lblIntegrationTitle;
    private Label lblIntegrationSubtitle;
    private Label lblInstallDir;
    private TextBox txtPath;
    private Button btnBrowse;
    private CheckBox chkDesktop;
    private CheckBox chkStartMenu;
    private CheckBox chkDefaultBrowser;
    private CheckBox chkOptimizeCache;

    // Step 5 Controls (Progress & Completion)
    private Label lblProgressTitle;
    private Label lblStatus;
    private ProgressBar progressBar;
    private ListBox lstLog;
    private CheckBox chkLaunch;

    // Footer Navigation
    private Panel footerPanel;
    private Button btnBack;
    private Button btnNext;
    private Button btnCancel;

    public InstallerWizardForm(WizardOptions initialOptions) {
        this.options = initialOptions;
        this.detectedSources = BrowserMigrationService.DiscoverInstalledBrowsers();
        if (this.detectedSources.Count > 0) {
            this.options.SelectedMigrationSource = this.detectedSources[0];
        }
        InitializeWizardUI();
        ApplyLocale(this.options.Locale, false);
        ShowStep(0, false);
    }

    protected override void OnShown(EventArgs e) {
        base.OnShown(e);
        this.TopMost = true;
        this.BringToFront();
        this.Activate();
        this.TopMost = false;
        FocusPrimaryControlForStep(currentStep);
    }

    protected override void OnFormClosing(FormClosingEventArgs e) {
        if (isInstalling) {
            e.Cancel = true;
            return;
        }
        base.OnFormClosing(e);
    }

    protected override bool ProcessCmdKey(ref Message msg, Keys keyData) {
        if (!isInstalling && !isInstalled) {
            if (keyData == (Keys.Alt | Keys.Left)) {
                if (currentStep > 0 && currentStep < 4 && btnBack.Enabled) {
                    ShowStep(currentStep - 1, true);
                    return true;
                }
            } else if (keyData == (Keys.Alt | Keys.Right)) {
                if (currentStep < 3 && btnNext.Enabled) {
                    ShowStep(currentStep + 1, true);
                    return true;
                }
            }
        }
        return base.ProcessCmdKey(ref msg, keyData);
    }

    private void InitializeWizardUI() {
        this.Size = new Size(680, 540);
        this.StartPosition = FormStartPosition.CenterScreen;
        this.FormBorderStyle = FormBorderStyle.FixedDialog;
        this.MaximizeBox = false;
        this.KeyPreview = true;
        this.Font = new Font("Segoe UI", 9.25F, FontStyle.Regular);
        this.BackColor = Color.FromArgb(248, 250, 252);
        this.AccessibleRole = AccessibleRole.Dialog;

        // 1. Header Panel (Dark Slate Corporate Branding)
        headerPanel = new Panel {
            Dock = DockStyle.Top,
            Height = 78,
            BackColor = Color.FromArgb(15, 23, 42),
            TabIndex = 0,
            TabStop = false
        };

        lblHeaderTitle = new Label {
            Font = new Font("Segoe UI", 13.5F, FontStyle.Bold),
            ForeColor = Color.FromArgb(56, 189, 248),
            Location = new Point(22, 12),
            AutoSize = true,
            TabIndex = 0,
            TabStop = false
        };

        lblHeaderSubtitle = new Label {
            Font = new Font("Segoe UI", 8.75F, FontStyle.Regular),
            ForeColor = Color.FromArgb(203, 213, 225),
            Location = new Point(24, 44),
            AutoSize = true,
            TabIndex = 1,
            TabStop = false
        };

        lblLang = new Label {
            Font = new Font("Segoe UI", 8.75F, FontStyle.Bold),
            ForeColor = Color.FromArgb(226, 232, 240),
            Location = new Point(445, 18),
            Size = new Size(80, 22),
            TextAlign = ContentAlignment.MiddleRight,
            UseMnemonic = true,
            TabIndex = 2,
            TabStop = false
        };

        cmbLanguage = new ComboBox {
            DropDownStyle = ComboBoxStyle.DropDownList,
            Font = new Font("Segoe UI", 9F, FontStyle.Regular),
            Location = new Point(530, 15),
            Size = new Size(120, 26),
            TabIndex = 3,
            TabStop = true,
            AccessibleRole = AccessibleRole.ComboBox
        };
        foreach (var loc in LocalizationManager.SupportedLocales) {
            cmbLanguage.Items.Add(loc);
        }
        cmbLanguage.SelectedItem = this.options.Locale;
        cmbLanguage.SelectedIndexChanged += delegate {
            var sel = cmbLanguage.SelectedItem as InstallerLocale;
            if (sel != null) {
                this.options.Locale = sel;
                ApplyLocale(sel, true);
            }
        };

        // Invisible Accessible Live Region for Screen Readers
        lblLiveRegion = new Label {
            Location = new Point(0, 0),
            Size = new Size(1, 1),
            TabStop = false,
            AccessibleRole = AccessibleRole.StatusBar
        };

        headerPanel.Controls.Add(lblHeaderTitle);
        headerPanel.Controls.Add(lblHeaderSubtitle);
        headerPanel.Controls.Add(lblLang);
        headerPanel.Controls.Add(cmbLanguage);
        headerPanel.Controls.Add(lblLiveRegion);

        // 2. Step Indicator Bar
        stepBarPanel = new Panel {
            Dock = DockStyle.Top,
            Height = 36,
            BackColor = Color.FromArgb(226, 232, 240),
            TabIndex = 1,
            TabStop = false
        };
        int badgeWidth = 132;
        for (int i = 0; i < 5; i++) {
            stepBadges[i] = new Label {
                Location = new Point(8 + i * badgeWidth, 4),
                Size = new Size(badgeWidth - 4, 28),
                TextAlign = ContentAlignment.MiddleCenter,
                Font = new Font("Segoe UI", 8.5F, FontStyle.Bold),
                BackColor = Color.Transparent,
                ForeColor = Color.FromArgb(71, 85, 105),
                TabIndex = i,
                TabStop = false
            };
            stepBarPanel.Controls.Add(stepBadges[i]);
        }

        // 3. Initialize all 5 step panels (TabIndex = 10..14)
        for (int i = 0; i < 5; i++) {
            stepPanels[i] = new Panel {
                Location = new Point(0, 114),
                Size = new Size(664, 330),
                BackColor = Color.FromArgb(248, 250, 252),
                Visible = false,
                TabIndex = 10 + i,
                TabStop = false,
                AccessibleRole = AccessibleRole.Grouping
            };
            this.Controls.Add(stepPanels[i]);
        }

        BuildStep1Panel(stepPanels[0]);
        BuildStep2Panel(stepPanels[1]);
        BuildStep3Panel(stepPanels[2]);
        BuildStep4Panel(stepPanels[3]);
        BuildStep5Panel(stepPanels[4]);

        // 4. Footer Navigation Bar (TabIndex = 50 -> Back: 0, Next: 1, Cancel: 2)
        // Standard Windows accessible button order: [Back] [Next/Install] [Cancel]
        footerPanel = new Panel {
            Dock = DockStyle.Bottom,
            Height = 58,
            BackColor = Color.White,
            TabIndex = 50,
            TabStop = false
        };

        btnBack = new Button {
            Location = new Point(302, 12),
            Size = new Size(110, 34),
            FlatStyle = FlatStyle.System,
            UseMnemonic = true,
            TabIndex = 0,
            TabStop = true,
            AccessibleRole = AccessibleRole.PushButton
        };
        btnBack.Click += delegate {
            if (currentStep > 0 && !isInstalling && !isInstalled) {
                ShowStep(currentStep - 1, true);
            }
        };

        btnNext = new Button {
            Location = new Point(418, 12),
            Size = new Size(132, 34),
            FlatStyle = FlatStyle.System,
            Font = new Font("Segoe UI", 9.25F, FontStyle.Bold),
            UseMnemonic = true,
            TabIndex = 1,
            TabStop = true,
            AccessibleRole = AccessibleRole.PushButton
        };
        btnNext.Click += BtnNext_Click;

        btnCancel = new Button {
            Location = new Point(556, 12),
            Size = new Size(94, 34),
            FlatStyle = FlatStyle.System,
            UseMnemonic = true,
            TabIndex = 2,
            TabStop = true,
            AccessibleRole = AccessibleRole.PushButton
        };
        btnCancel.Click += delegate {
            if (!isInstalling) {
                if (isInstalled) {
                    this.Close();
                } else {
                    var res = MessageBox.Show(
                        this,
                        this.options.Locale.CancelInstallConfirm,
                        this.options.Locale.WindowTitle,
                        MessageBoxButtons.YesNo,
                        MessageBoxIcon.Question
                    );
                    if (res == DialogResult.Yes) {
                        this.Close();
                    }
                }
            }
        };

        footerPanel.Controls.Add(btnBack);
        footerPanel.Controls.Add(btnNext);
        footerPanel.Controls.Add(btnCancel);

        this.Controls.Add(footerPanel);
        this.Controls.Add(stepBarPanel);
        this.Controls.Add(headerPanel);

        this.AcceptButton = btnNext;
        this.CancelButton = btnCancel;
    }

    private void BuildStep1Panel(Panel p) {
        lblWelcomeTitle = new Label {
            Location = new Point(24, 16),
            Size = new Size(615, 26),
            Font = new Font("Segoe UI", 12F, FontStyle.Bold),
            ForeColor = Color.FromArgb(15, 23, 42),
            TabIndex = 0,
            TabStop = false
        };
        lblWelcomeIntro = new Label {
            Location = new Point(24, 46),
            Size = new Size(615, 42),
            ForeColor = Color.FromArgb(51, 65, 85),
            TabIndex = 1,
            TabStop = false
        };

        grpSysCheck = new GroupBox {
            Location = new Point(24, 94),
            Size = new Size(615, 76),
            Font = new Font("Segoe UI", 9F, FontStyle.Bold),
            ForeColor = Color.FromArgb(30, 41, 59),
            TabIndex = 2,
            TabStop = false
        };
        lblSysArch = new Label {
            Location = new Point(16, 24),
            Size = new Size(580, 20),
            Font = new Font("Segoe UI", 9F, FontStyle.Regular),
            ForeColor = Color.FromArgb(22, 101, 52),
            TabIndex = 0,
            TabStop = false
        };
        lblSysDisk = new Label {
            Location = new Point(16, 46),
            Size = new Size(580, 20),
            Font = new Font("Segoe UI", 9F, FontStyle.Regular),
            ForeColor = Color.FromArgb(22, 101, 52),
            TabIndex = 1,
            TabStop = false
        };
        grpSysCheck.Controls.Add(lblSysArch);
        grpSysCheck.Controls.Add(lblSysDisk);

        grpInstallMode = new GroupBox {
            Location = new Point(24, 180),
            Size = new Size(615, 128),
            Font = new Font("Segoe UI", 9F, FontStyle.Bold),
            ForeColor = Color.FromArgb(30, 41, 59),
            TabIndex = 3,
            TabStop = false
        };
        rbModeStandard = new RadioButton {
            Location = new Point(18, 26),
            Size = new Size(580, 24),
            Font = new Font("Segoe UI", 9F, FontStyle.Regular),
            UseMnemonic = true,
            Checked = (options.InstallMode == InstallModeType.Standard),
            TabIndex = 0,
            TabStop = (options.InstallMode == InstallModeType.Standard)
        };
        rbModeUpdate = new RadioButton {
            Location = new Point(18, 58),
            Size = new Size(580, 24),
            Font = new Font("Segoe UI", 9F, FontStyle.Regular),
            UseMnemonic = true,
            Checked = (options.InstallMode == InstallModeType.UpdateOrRepair),
            TabIndex = 1,
            TabStop = (options.InstallMode == InstallModeType.UpdateOrRepair)
        };
        rbModePortable = new RadioButton {
            Location = new Point(18, 90),
            Size = new Size(580, 24),
            Font = new Font("Segoe UI", 9F, FontStyle.Regular),
            UseMnemonic = true,
            Checked = (options.InstallMode == InstallModeType.Portable),
            TabIndex = 2,
            TabStop = (options.InstallMode == InstallModeType.Portable)
        };
        grpInstallMode.Controls.Add(rbModeStandard);
        grpInstallMode.Controls.Add(rbModeUpdate);
        grpInstallMode.Controls.Add(rbModePortable);

        p.Controls.Add(lblWelcomeTitle);
        p.Controls.Add(lblWelcomeIntro);
        p.Controls.Add(grpSysCheck);
        p.Controls.Add(grpInstallMode);
    }

    private void BuildStep2Panel(Panel p) {
        lblMigrationTitle = new Label {
            Location = new Point(24, 16),
            Size = new Size(615, 26),
            Font = new Font("Segoe UI", 12F, FontStyle.Bold),
            ForeColor = Color.FromArgb(15, 23, 42),
            TabIndex = 0,
            TabStop = false
        };
        lblMigrationSubtitle = new Label {
            Location = new Point(24, 44),
            Size = new Size(615, 38),
            ForeColor = Color.FromArgb(51, 65, 85),
            TabIndex = 1,
            TabStop = false
        };

        chkEnableMigration = new CheckBox {
            Location = new Point(26, 88),
            Size = new Size(600, 24),
            Font = new Font("Segoe UI", 9.5F, FontStyle.Bold),
            UseMnemonic = true,
            Checked = false,
            Enabled = (detectedSources.Count > 0),
            TabIndex = 2,
            TabStop = true
        };

        lblMigrationSource = new Label {
            Location = new Point(26, 120),
            Size = new Size(210, 22),
            Font = new Font("Segoe UI", 9F, FontStyle.Bold),
            UseMnemonic = true,
            TabIndex = 3,
            TabStop = false
        };

        cmbMigrationSource = new ComboBox {
            DropDownStyle = ComboBoxStyle.DropDownList,
            Location = new Point(240, 117),
            Size = new Size(395, 26),
            Enabled = false,
            TabIndex = 4,
            TabStop = true
        };
        foreach (var src in detectedSources) {
            cmbMigrationSource.Items.Add(src);
        }
        if (cmbMigrationSource.Items.Count > 0) {
            cmbMigrationSource.SelectedIndex = 0;
        }

        grpMigrationItems = new GroupBox {
            Location = new Point(24, 154),
            Size = new Size(615, 118),
            Font = new Font("Segoe UI", 9F, FontStyle.Bold),
            Enabled = false,
            TabIndex = 5,
            TabStop = false
        };
        chkMigBookmarks = new CheckBox {
            Location = new Point(18, 26),
            Size = new Size(575, 22),
            Font = new Font("Segoe UI", 9F, FontStyle.Regular),
            UseMnemonic = true,
            Checked = true,
            TabIndex = 0,
            TabStop = true
        };
        chkMigHistory = new CheckBox {
            Location = new Point(18, 54),
            Size = new Size(575, 22),
            Font = new Font("Segoe UI", 9F, FontStyle.Regular),
            UseMnemonic = true,
            Checked = true,
            TabIndex = 1,
            TabStop = true
        };
        chkMigPasswords = new CheckBox {
            Location = new Point(18, 82),
            Size = new Size(575, 22),
            Font = new Font("Segoe UI", 9F, FontStyle.Regular),
            UseMnemonic = true,
            Checked = true,
            TabIndex = 2,
            TabStop = true
        };
        grpMigrationItems.Controls.Add(chkMigBookmarks);
        grpMigrationItems.Controls.Add(chkMigHistory);
        grpMigrationItems.Controls.Add(chkMigPasswords);

        chkShowBookmarksBar = new CheckBox {
            Location = new Point(26, 282),
            Size = new Size(600, 24),
            UseMnemonic = true,
            Checked = true,
            TabIndex = 6,
            TabStop = true
        };

        chkEnableMigration.CheckedChanged += delegate {
            bool en = chkEnableMigration.Checked && detectedSources.Count > 0;
            cmbMigrationSource.Enabled = en;
            grpMigrationItems.Enabled = en;
        };

        p.Controls.Add(lblMigrationTitle);
        p.Controls.Add(lblMigrationSubtitle);
        p.Controls.Add(chkEnableMigration);
        p.Controls.Add(lblMigrationSource);
        p.Controls.Add(cmbMigrationSource);
        p.Controls.Add(grpMigrationItems);
        p.Controls.Add(chkShowBookmarksBar);
    }

    private void BuildStep3Panel(Panel p) {
        lblStudioTitle = new Label {
            Location = new Point(24, 12),
            Size = new Size(615, 24),
            Font = new Font("Segoe UI", 11.5F, FontStyle.Bold),
            ForeColor = Color.FromArgb(15, 23, 42),
            TabIndex = 0,
            TabStop = false
        };
        lblStudioSubtitle = new Label {
            Location = new Point(24, 38),
            Size = new Size(615, 22),
            ForeColor = Color.FromArgb(51, 65, 85),
            TabIndex = 1,
            TabStop = false
        };

        grpTheme = new GroupBox {
            Location = new Point(24, 64),
            Size = new Size(298, 108),
            Font = new Font("Segoe UI", 9F, FontStyle.Bold),
            TabIndex = 2,
            TabStop = false
        };
        rbThemeSystem = new RadioButton {
            Location = new Point(14, 24),
            Size = new Size(275, 22),
            Font = new Font("Segoe UI", 8.75F, FontStyle.Regular),
            UseMnemonic = true,
            Checked = true,
            TabIndex = 0,
            TabStop = true
        };
        rbThemeDark = new RadioButton {
            Location = new Point(14, 50),
            Size = new Size(275, 22),
            Font = new Font("Segoe UI", 8.75F, FontStyle.Regular),
            UseMnemonic = true,
            TabIndex = 1,
            TabStop = false
        };
        rbThemeLight = new RadioButton {
            Location = new Point(14, 76),
            Size = new Size(275, 22),
            Font = new Font("Segoe UI", 8.75F, FontStyle.Regular),
            UseMnemonic = true,
            TabIndex = 2,
            TabStop = false
        };
        grpTheme.Controls.Add(rbThemeSystem);
        grpTheme.Controls.Add(rbThemeDark);
        grpTheme.Controls.Add(rbThemeLight);

        grpLayout = new GroupBox {
            Location = new Point(340, 64),
            Size = new Size(299, 108),
            Font = new Font("Segoe UI", 9F, FontStyle.Bold),
            TabIndex = 3,
            TabStop = false
        };
        rbLayoutHorizontal = new RadioButton {
            Location = new Point(14, 24),
            Size = new Size(275, 22),
            Font = new Font("Segoe UI", 8.75F, FontStyle.Regular),
            UseMnemonic = true,
            Checked = true,
            TabIndex = 0,
            TabStop = true
        };
        rbLayoutMultiRow = new RadioButton {
            Location = new Point(14, 50),
            Size = new Size(275, 22),
            Font = new Font("Segoe UI", 8.75F, FontStyle.Regular),
            UseMnemonic = true,
            TabIndex = 1,
            TabStop = false
        };
        rbLayoutVertical = new RadioButton {
            Location = new Point(14, 76),
            Size = new Size(275, 22),
            Font = new Font("Segoe UI", 8.75F, FontStyle.Regular),
            UseMnemonic = true,
            TabIndex = 2,
            TabStop = false
        };
        grpLayout.Controls.Add(rbLayoutHorizontal);
        grpLayout.Controls.Add(rbLayoutMultiRow);
        grpLayout.Controls.Add(rbLayoutVertical);

        grpPrivacy = new GroupBox {
            Location = new Point(24, 180),
            Size = new Size(615, 86),
            Font = new Font("Segoe UI", 9F, FontStyle.Bold),
            TabIndex = 4,
            TabStop = false
        };
        rbPrivacyBalanced = new RadioButton {
            Location = new Point(14, 24),
            Size = new Size(585, 22),
            Font = new Font("Segoe UI", 8.75F, FontStyle.Regular),
            UseMnemonic = true,
            Checked = true,
            TabIndex = 0,
            TabStop = true
        };
        rbPrivacyStrict = new RadioButton {
            Location = new Point(14, 52),
            Size = new Size(585, 22),
            Font = new Font("Segoe UI", 8.75F, FontStyle.Regular),
            UseMnemonic = true,
            TabIndex = 1,
            TabStop = false
        };
        grpPrivacy.Controls.Add(rbPrivacyBalanced);
        grpPrivacy.Controls.Add(rbPrivacyStrict);

        chkSleepingTabs = new CheckBox {
            Location = new Point(26, 276),
            Size = new Size(610, 24),
            UseMnemonic = true,
            Checked = true,
            TabIndex = 5,
            TabStop = true
        };

        p.Controls.Add(lblStudioTitle);
        p.Controls.Add(lblStudioSubtitle);
        p.Controls.Add(grpTheme);
        p.Controls.Add(grpLayout);
        p.Controls.Add(grpPrivacy);
        p.Controls.Add(chkSleepingTabs);
    }

    private void BuildStep4Panel(Panel p) {
        lblIntegrationTitle = new Label {
            Location = new Point(24, 16),
            Size = new Size(615, 26),
            Font = new Font("Segoe UI", 12F, FontStyle.Bold),
            ForeColor = Color.FromArgb(15, 23, 42),
            TabIndex = 0,
            TabStop = false
        };
        lblIntegrationSubtitle = new Label {
            Location = new Point(24, 44),
            Size = new Size(615, 28),
            ForeColor = Color.FromArgb(51, 65, 85),
            TabIndex = 1,
            TabStop = false
        };

        lblInstallDir = new Label {
            Location = new Point(24, 82),
            AutoSize = true,
            Font = new Font("Segoe UI", 9F, FontStyle.Bold),
            UseMnemonic = true,
            TabIndex = 2,
            TabStop = false
        };
        txtPath = new TextBox {
            Text = options.TargetDir,
            Location = new Point(24, 106),
            Size = new Size(505, 26),
            ReadOnly = false,
            BackColor = Color.White,
            TabIndex = 3,
            TabStop = true
        };
        txtPath.TextChanged += delegate {
            options.TargetDir = txtPath.Text.Trim();
            UpdateDiskSpaceLabel();
        };
        btnBrowse = new Button {
            Location = new Point(538, 104),
            Size = new Size(100, 28),
            FlatStyle = FlatStyle.System,
            UseMnemonic = true,
            TabIndex = 4,
            TabStop = true
        };
        btnBrowse.Click += delegate {
            using (var fbd = new FolderBrowserDialog()) {
                fbd.Description = this.options.Locale.FolderDialogDescription;
                fbd.SelectedPath = txtPath.Text;
                if (fbd.ShowDialog(this) == DialogResult.OK) {
                    txtPath.Text = fbd.SelectedPath;
                    options.TargetDir = fbd.SelectedPath;
                    UpdateDiskSpaceLabel();
                }
            }
            btnBrowse.Focus();
            ScreenReaderHelper.NotifyFocusChanged(btnBrowse);
        };

        chkDesktop = new CheckBox {
            Location = new Point(26, 152),
            Size = new Size(600, 24),
            UseMnemonic = true,
            Checked = true,
            TabIndex = 5,
            TabStop = true
        };
        chkStartMenu = new CheckBox {
            Location = new Point(26, 184),
            Size = new Size(600, 24),
            UseMnemonic = true,
            Checked = true,
            TabIndex = 6,
            TabStop = true
        };
        chkDefaultBrowser = new CheckBox {
            Location = new Point(26, 216),
            Size = new Size(600, 24),
            UseMnemonic = true,
            Checked = true,
            TabIndex = 7,
            TabStop = true
        };
        chkOptimizeCache = new CheckBox {
            Location = new Point(26, 248),
            Size = new Size(600, 24),
            UseMnemonic = true,
            Checked = true,
            TabIndex = 8,
            TabStop = true
        };

        p.Controls.Add(lblIntegrationTitle);
        p.Controls.Add(lblIntegrationSubtitle);
        p.Controls.Add(lblInstallDir);
        p.Controls.Add(txtPath);
        p.Controls.Add(btnBrowse);
        p.Controls.Add(chkDesktop);
        p.Controls.Add(chkStartMenu);
        p.Controls.Add(chkDefaultBrowser);
        p.Controls.Add(chkOptimizeCache);
    }

    private void BuildStep5Panel(Panel p) {
        lblProgressTitle = new Label {
            Location = new Point(24, 16),
            Size = new Size(615, 26),
            Font = new Font("Segoe UI", 12F, FontStyle.Bold),
            ForeColor = Color.FromArgb(15, 23, 42),
            TabIndex = 0,
            TabStop = false
        };
        lblStatus = new Label {
            Location = new Point(24, 48),
            Size = new Size(615, 22),
            Font = new Font("Segoe UI", 9.5F, FontStyle.Bold),
            ForeColor = Color.FromArgb(37, 99, 235),
            TabIndex = 1,
            TabStop = false,
            AccessibleRole = AccessibleRole.StaticText
        };
        progressBar = new ProgressBar {
            Location = new Point(24, 76),
            Size = new Size(615, 22),
            Value = 0,
            TabIndex = 2,
            TabStop = false,
            AccessibleRole = AccessibleRole.ProgressBar
        };
        lstLog = new ListBox {
            Location = new Point(24, 110),
            Size = new Size(615, 160),
            Font = new Font("Consolas", 8.75F, FontStyle.Regular),
            BackColor = Color.FromArgb(15, 23, 42),
            ForeColor = Color.FromArgb(226, 232, 240),
            BorderStyle = BorderStyle.FixedSingle,
            TabIndex = 3,
            TabStop = true,
            AccessibleRole = AccessibleRole.List
        };
        chkLaunch = new CheckBox {
            Location = new Point(26, 282),
            Size = new Size(600, 24),
            Font = new Font("Segoe UI", 9.5F, FontStyle.Bold),
            UseMnemonic = true,
            Checked = true,
            Visible = false,
            TabIndex = 4,
            TabStop = true
        };

        p.Controls.Add(lblProgressTitle);
        p.Controls.Add(lblStatus);
        p.Controls.Add(progressBar);
        p.Controls.Add(lstLog);
        p.Controls.Add(chkLaunch);
    }

    private void UpdateDiskSpaceLabel() {
        double freeGb = SystemPreflightService.GetAvailableFreeSpaceGb(options.TargetDir);
        lblSysDisk.Text = string.Format(options.Locale.SysDiskOkFormat, freeGb.ToString("0.0"));
        lblSysDisk.AccessibleName = lblSysDisk.Text;
        grpSysCheck.AccessibleDescription = lblSysArch.Text + ". " + lblSysDisk.Text;
    }

    public void ApplyLocale(InstallerLocale loc, bool preserveLanguageFocus) {
        if (loc == null) return;
        this.Text = loc.WindowTitle;

        bool newRtl = (loc.Code == "ar");
        if (this.RightToLeftLayout != newRtl) {
            this.RightToLeft = newRtl ? RightToLeft.Yes : RightToLeft.No;
            this.RightToLeftLayout = newRtl;
        }

        lblHeaderTitle.Text = loc.HeaderTitle;
        lblHeaderSubtitle.Text = loc.HeaderSubtitle;
        lblLang.Text = loc.LanguageLabel;
        cmbLanguage.AccessibleName = InstallerLocale.StripMnemonic(loc.LanguageLabel);

        stepBadges[0].Text = loc.Step1Badge;
        stepBadges[1].Text = loc.Step2Badge;
        stepBadges[2].Text = loc.Step3Badge;
        stepBadges[3].Text = loc.Step4Badge;
        stepBadges[4].Text = loc.Step5Badge;

        // Step 1
        lblWelcomeTitle.Text = loc.WelcomeTitle;
        lblWelcomeIntro.Text = loc.WelcomeIntro;
        grpSysCheck.Text = loc.SysCheckTitle;
        grpSysCheck.AccessibleName = loc.SysCheckTitle;
        lblSysArch.Text = loc.SysArchOk;
        lblSysArch.AccessibleName = loc.SysArchOk;
        UpdateDiskSpaceLabel();

        string sysSummary = loc.WelcomeIntro + " " + loc.SysArchOk + ". " + lblSysDisk.Text;
        grpInstallMode.Text = loc.SysModeTitle;
        grpInstallMode.AccessibleName = loc.SysModeTitle;
        grpInstallMode.AccessibleDescription = sysSummary;

        rbModeStandard.Text = loc.SysModeStandard;
        rbModeStandard.AccessibleName = InstallerLocale.StripMnemonic(loc.SysModeStandard);
        rbModeStandard.AccessibleDescription = sysSummary;

        rbModeUpdate.Text = loc.SysModeUpdate;
        rbModeUpdate.AccessibleName = InstallerLocale.StripMnemonic(loc.SysModeUpdate);
        rbModeUpdate.AccessibleDescription = sysSummary;

        rbModePortable.Text = loc.SysModePortable;
        rbModePortable.AccessibleName = InstallerLocale.StripMnemonic(loc.SysModePortable);
        rbModePortable.AccessibleDescription = sysSummary;

        // Step 2
        lblMigrationTitle.Text = loc.MigrationTitle;
        lblMigrationSubtitle.Text = loc.MigrationSubtitle;
        chkEnableMigration.Text = loc.MigrationEnableCheckbox;
        chkEnableMigration.AccessibleName = InstallerLocale.StripMnemonic(loc.MigrationEnableCheckbox);
        chkEnableMigration.AccessibleDescription = loc.MigrationSubtitle;
        lblMigrationSource.Text = loc.MigrationSourceLabel;
        cmbMigrationSource.AccessibleName = InstallerLocale.StripMnemonic(loc.MigrationSourceLabel);
        if (detectedSources.Count == 0) {
            cmbMigrationSource.Items.Clear();
            cmbMigrationSource.Items.Add(loc.MigrationNoSourceFound);
            cmbMigrationSource.SelectedIndex = 0;
            chkEnableMigration.AccessibleDescription = loc.MigrationNoSourceFound;
        }
        grpMigrationItems.Text = loc.MigrationItemsGroup;
        grpMigrationItems.AccessibleName = loc.MigrationItemsGroup;
        chkMigBookmarks.Text = loc.MigrationBookmarks;
        chkMigBookmarks.AccessibleName = InstallerLocale.StripMnemonic(loc.MigrationBookmarks);
        chkMigHistory.Text = loc.MigrationHistory;
        chkMigHistory.AccessibleName = InstallerLocale.StripMnemonic(loc.MigrationHistory);
        chkMigPasswords.Text = loc.MigrationPasswords;
        chkMigPasswords.AccessibleName = InstallerLocale.StripMnemonic(loc.MigrationPasswords);
        chkShowBookmarksBar.Text = loc.MigrationShowBookmarksBar;
        chkShowBookmarksBar.AccessibleName = InstallerLocale.StripMnemonic(loc.MigrationShowBookmarksBar);

        // Step 3
        lblStudioTitle.Text = loc.StudioTitle;
        lblStudioSubtitle.Text = loc.StudioSubtitle;
        grpTheme.Text = loc.ThemeGroupTitle;
        grpTheme.AccessibleName = loc.ThemeGroupTitle;
        rbThemeSystem.Text = loc.ThemeSystem;
        rbThemeSystem.AccessibleName = loc.ThemeGroupTitle + ": " + InstallerLocale.StripMnemonic(loc.ThemeSystem);
        rbThemeDark.Text = loc.ThemeDark;
        rbThemeDark.AccessibleName = loc.ThemeGroupTitle + ": " + InstallerLocale.StripMnemonic(loc.ThemeDark);
        rbThemeLight.Text = loc.ThemeLight;
        rbThemeLight.AccessibleName = loc.ThemeGroupTitle + ": " + InstallerLocale.StripMnemonic(loc.ThemeLight);

        grpLayout.Text = loc.LayoutGroupTitle;
        grpLayout.AccessibleName = loc.LayoutGroupTitle;
        rbLayoutHorizontal.Text = loc.LayoutHorizontal;
        rbLayoutHorizontal.AccessibleName = loc.LayoutGroupTitle + ": " + InstallerLocale.StripMnemonic(loc.LayoutHorizontal);
        rbLayoutMultiRow.Text = loc.LayoutMultiRow;
        rbLayoutMultiRow.AccessibleName = loc.LayoutGroupTitle + ": " + InstallerLocale.StripMnemonic(loc.LayoutMultiRow);
        rbLayoutVertical.Text = loc.LayoutVertical;
        rbLayoutVertical.AccessibleName = loc.LayoutGroupTitle + ": " + InstallerLocale.StripMnemonic(loc.LayoutVertical);

        grpPrivacy.Text = loc.PrivacyGroupTitle;
        grpPrivacy.AccessibleName = loc.PrivacyGroupTitle;
        rbPrivacyBalanced.Text = loc.PrivacyBalanced;
        rbPrivacyBalanced.AccessibleName = loc.PrivacyGroupTitle + ": " + InstallerLocale.StripMnemonic(loc.PrivacyBalanced);
        rbPrivacyStrict.Text = loc.PrivacyStrict;
        rbPrivacyStrict.AccessibleName = loc.PrivacyGroupTitle + ": " + InstallerLocale.StripMnemonic(loc.PrivacyStrict);
        chkSleepingTabs.Text = loc.PerfSleepingTabs;
        chkSleepingTabs.AccessibleName = InstallerLocale.StripMnemonic(loc.PerfSleepingTabs);

        // Step 4
        lblIntegrationTitle.Text = loc.IntegrationTitle;
        lblIntegrationSubtitle.Text = loc.IntegrationSubtitle;
        lblInstallDir.Text = loc.InstallDirLabel;
        txtPath.AccessibleName = InstallerLocale.StripMnemonic(loc.InstallDirLabel);
        txtPath.AccessibleDescription = loc.IntegrationSubtitle;
        btnBrowse.Text = loc.BrowseButton;
        btnBrowse.AccessibleName = InstallerLocale.StripMnemonic(loc.BrowseButton);
        chkDesktop.Text = loc.DesktopShortcut;
        chkDesktop.AccessibleName = InstallerLocale.StripMnemonic(loc.DesktopShortcut);
        chkStartMenu.Text = loc.StartMenuShortcut;
        chkStartMenu.AccessibleName = InstallerLocale.StripMnemonic(loc.StartMenuShortcut);
        chkDefaultBrowser.Text = loc.RegisterDefaultBrowser;
        chkDefaultBrowser.AccessibleName = InstallerLocale.StripMnemonic(loc.RegisterDefaultBrowser);
        chkOptimizeCache.Text = loc.OptimizeCacheOption;
        chkOptimizeCache.AccessibleName = InstallerLocale.StripMnemonic(loc.OptimizeCacheOption);

        // Step 5
        lblProgressTitle.Text = loc.ProgressTitle;
        progressBar.AccessibleName = loc.ProgressTitle;
        lstLog.AccessibleName = loc.LogListAccessibleName;
        chkLaunch.Text = loc.LaunchAfterInstall;
        chkLaunch.AccessibleName = InstallerLocale.StripMnemonic(loc.LaunchAfterInstall);

        // Step panels AccessibleName
        stepPanels[0].AccessibleName = string.Format(loc.StepAnnouncementFormat, 1, loc.WelcomeTitle);
        stepPanels[1].AccessibleName = string.Format(loc.StepAnnouncementFormat, 2, loc.MigrationTitle);
        stepPanels[2].AccessibleName = string.Format(loc.StepAnnouncementFormat, 3, loc.StudioTitle);
        stepPanels[3].AccessibleName = string.Format(loc.StepAnnouncementFormat, 4, loc.IntegrationTitle);
        stepPanels[4].AccessibleName = string.Format(loc.StepAnnouncementFormat, 5, loc.ProgressTitle);

        // Footer buttons
        btnBack.Text = loc.BackButton;
        btnBack.AccessibleName = InstallerLocale.StripMnemonic(loc.BackButton);
        btnCancel.Text = loc.CancelButton;
        btnCancel.AccessibleName = InstallerLocale.StripMnemonic(loc.CancelButton);
        UpdateNavigationButtons();

        if (preserveLanguageFocus && cmbLanguage.CanFocus) {
            cmbLanguage.Focus();
            ScreenReaderHelper.NotifyFocusChanged(cmbLanguage);
        }
    }

    private string GetStepHeading(int stepIndex) {
        var loc = this.options.Locale;
        switch (stepIndex) {
            case 0: return loc.WelcomeTitle;
            case 1: return loc.MigrationTitle;
            case 2: return loc.StudioTitle;
            case 3: return loc.IntegrationTitle;
            case 4: return loc.ProgressTitle;
            default: return loc.HeaderTitle;
        }
    }

    private void FocusPrimaryControlForStep(int stepIndex) {
        Control target = null;
        switch (stepIndex) {
            case 0:
                if (rbModeUpdate.Checked) target = rbModeUpdate;
                else if (rbModePortable.Checked) target = rbModePortable;
                else target = rbModeStandard;
                break;
            case 1:
                target = chkEnableMigration.Enabled ? (Control)chkEnableMigration : (Control)chkShowBookmarksBar;
                break;
            case 2:
                if (rbThemeDark.Checked) target = rbThemeDark;
                else if (rbThemeLight.Checked) target = rbThemeLight;
                else target = rbThemeSystem;
                break;
            case 3:
                target = txtPath;
                break;
            case 4:
                target = (isInstalled && chkLaunch.Visible) ? (Control)chkLaunch : (Control)lstLog;
                break;
        }

        if (target != null && target.CanFocus) {
            this.ActiveControl = target;
            target.Focus();
            ScreenReaderHelper.NotifyFocusChanged(target);
        }
    }

    private void ShowStep(int stepIndex, bool moveFocus) {
        currentStep = stepIndex;
        for (int i = 0; i < 5; i++) {
            stepPanels[i].Visible = (i == stepIndex);
            if (i == stepIndex) {
                stepBadges[i].BackColor = Color.FromArgb(37, 99, 235);
                stepBadges[i].ForeColor = Color.White;
            } else if (i < stepIndex) {
                stepBadges[i].BackColor = Color.FromArgb(219, 234, 254);
                stepBadges[i].ForeColor = Color.FromArgb(30, 64, 175);
            } else {
                stepBadges[i].BackColor = Color.Transparent;
                stepBadges[i].ForeColor = Color.FromArgb(71, 85, 105);
            }
        }

        UpdateNavigationButtons();

        var loc = this.options.Locale;
        string stepTitle = GetStepHeading(stepIndex);
        string stepAnnouncement = string.Format(loc.StepAnnouncementFormat, stepIndex + 1, stepTitle);
        this.Text = loc.WindowTitle + " - " + stepAnnouncement;
        ScreenReaderHelper.NotifyLiveStatusChange(lblLiveRegion, stepAnnouncement);

        if (moveFocus) {
            this.BeginInvoke((MethodInvoker)delegate {
                FocusPrimaryControlForStep(stepIndex);
            });
        }
    }

    private void UpdateNavigationButtons() {
        var loc = this.options.Locale;
        bool canGoBack = (currentStep > 0 && currentStep < 4 && !isInstalling && !isInstalled);

        // If btnBack is about to be disabled while holding focus, transfer focus safely first
        if (!canGoBack && btnBack.Focused) {
            if (btnNext.Enabled && btnNext.CanFocus) {
                btnNext.Focus();
            }
        }
        btnBack.Enabled = canGoBack;

        if (isInstalled) {
            btnNext.Text = loc.FinishButton;
            btnNext.AccessibleName = InstallerLocale.StripMnemonic(loc.FinishButton);
            btnNext.Enabled = true;
            btnCancel.Visible = false;
        } else if (currentStep == 3) {
            btnNext.Text = loc.InstallButton;
            btnNext.AccessibleName = InstallerLocale.StripMnemonic(loc.InstallButton);
            btnNext.Enabled = !isInstalling;
        } else if (currentStep == 4) {
            btnNext.Text = loc.FinishButton;
            btnNext.AccessibleName = InstallerLocale.StripMnemonic(loc.FinishButton);
            btnNext.Enabled = isInstalled;
        } else {
            btnNext.Text = loc.NextButton;
            btnNext.AccessibleName = InstallerLocale.StripMnemonic(loc.NextButton);
            btnNext.Enabled = true;
        }
    }

    private void SyncOptionsFromUI() {
        if (rbModePortable.Checked) options.InstallMode = InstallModeType.Portable;
        else if (rbModeUpdate.Checked) options.InstallMode = InstallModeType.UpdateOrRepair;
        else options.InstallMode = InstallModeType.Standard;

        options.EnableMigration = chkEnableMigration.Checked && detectedSources.Count > 0;
        options.SelectedMigrationSource = cmbMigrationSource.SelectedItem as DetectedBrowserSource;
        options.ImportBookmarks = chkMigBookmarks.Checked;
        options.ImportHistory = chkMigHistory.Checked;
        options.ImportPasswords = chkMigPasswords.Checked;
        options.AlwaysShowBookmarksBar = chkShowBookmarksBar.Checked;

        if (rbThemeDark.Checked) options.Theme = BrowserThemeOption.Dark;
        else if (rbThemeLight.Checked) options.Theme = BrowserThemeOption.Light;
        else options.Theme = BrowserThemeOption.System;

        if (rbLayoutMultiRow.Checked) options.TabLayout = TabLayoutOption.MultiRow;
        else if (rbLayoutVertical.Checked) options.TabLayout = TabLayoutOption.Vertical;
        else options.TabLayout = TabLayoutOption.Horizontal;

        options.PrivacyShield = rbPrivacyStrict.Checked ? PrivacyShieldOption.Strict : PrivacyShieldOption.Balanced;
        options.EnableSleepingTabsAndDownloader = chkSleepingTabs.Checked;

        options.TargetDir = txtPath.Text.Trim();
        options.CreateDesktopShortcut = chkDesktop.Checked;
        options.CreateStartMenuShortcut = chkStartMenu.Checked;
        options.RegisterAsDefaultBrowser = chkDefaultBrowser.Checked;
        options.OptimizeSystemAndLangCache = chkOptimizeCache.Checked;
        options.LaunchAfterInstall = chkLaunch.Checked;
    }

    private void BtnNext_Click(object sender, EventArgs e) {
        if (isInstalled) {
            SyncOptionsFromUI();
            if (options.LaunchAfterInstall) {
                try {
                    string runExe = Path.Combine(options.TargetDir, "g-browser.exe");
                    if (!File.Exists(runExe)) runExe = Path.Combine(options.TargetDir, "floorp.exe");
                    Process.Start(runExe);
                } catch {}
            }
            this.Close();
            return;
        }

        if (currentStep < 3) {
            ShowStep(currentStep + 1, true);
            return;
        }

        if (currentStep == 3) {
            SyncOptionsFromUI();
            ShowStep(4, true);
            StartInstallationAsync();
        }
    }

    private void AppendLog(string message, bool notifyScreenReader) {
        if (string.IsNullOrEmpty(message)) return;
        string stamped = "[" + DateTime.Now.ToString("HH:mm:ss") + "] " + message;
        if (lstLog.Items.Count == 0 || !string.Equals(Convert.ToString(lstLog.Items[lstLog.Items.Count - 1]), stamped, StringComparison.Ordinal)) {
            int idx = lstLog.Items.Add(stamped);
            lstLog.TopIndex = idx;
            lstLog.SelectedIndex = idx;
            if (notifyScreenReader) {
                ScreenReaderHelper.NotifyLiveStatusChange(lblStatus, message);
            }
        }
    }

    private void StartInstallationAsync() {
        isInstalling = true;
        lastAnnouncedMilestone = 0;
        cmbLanguage.Enabled = false;
        btnBack.Enabled = false;
        btnNext.Enabled = false;
        btnCancel.Enabled = false;

        // Move focus immediately to the progress log so focus is never trapped on a disabled button
        if (lstLog.CanFocus) {
            this.ActiveControl = lstLog;
            lstLog.Focus();
            ScreenReaderHelper.NotifyFocusChanged(lstLog);
        }

        var activeLocale = options.Locale;
        lblStatus.Text = activeLocale.ExtractingPackage;
        AppendLog(activeLocale.ExtractingPackage, true);

        var bw = new BackgroundWorker();
        bw.WorkerReportsProgress = true;
        bw.DoWork += delegate {
            Program.DoInstall(options, delegate(string msg, int pct) {
                bw.ReportProgress(pct, msg);
            });
        };
        bw.ProgressChanged += delegate(object s, ProgressChangedEventArgs ev) {
            int pct = Math.Min(100, Math.Max(0, ev.ProgressPercentage));
            progressBar.Value = pct;
            string msg = ev.UserState as string;
            if (!string.IsNullOrEmpty(msg)) {
                lblStatus.Text = msg;
                // Announce major stage transitions or 25% milestones without flooding screen readers
                bool isMilestone = (pct >= 70 && lastAnnouncedMilestone < 70) ||
                                   (pct >= 84 && lastAnnouncedMilestone < 84) ||
                                   (pct >= 96 && lastAnnouncedMilestone < 96);
                if (isMilestone) {
                    lastAnnouncedMilestone = pct;
                }
                AppendLog(msg, isMilestone);
            }
        };
        bw.RunWorkerCompleted += delegate(object s, RunWorkerCompletedEventArgs ev) {
            isInstalling = false;
            if (ev.Error != null) {
                string errMsg = activeLocale.ErrorPrefix + ev.Error.Message;
                lblStatus.ForeColor = Color.FromArgb(185, 28, 28);
                AppendLog(errMsg, true);
                btnBack.Enabled = true;
                btnCancel.Enabled = true;
                cmbLanguage.Enabled = true;
                if (btnBack.CanFocus) {
                    btnBack.Focus();
                    ScreenReaderHelper.NotifyFocusChanged(btnBack);
                }
            } else {
                isInstalled = true;
                progressBar.Value = 100;
                lblStatus.ForeColor = Color.FromArgb(22, 101, 52);
                AppendLog(activeLocale.CompletedStatus, false);
                AppendLog(activeLocale.CompletedDetails, false);
                ScreenReaderHelper.NotifyLiveStatusChange(lblStatus, activeLocale.CompletedStatus + " " + activeLocale.CompletedDetails);

                chkLaunch.Visible = true;
                UpdateNavigationButtons();

                this.BeginInvoke((MethodInvoker)delegate {
                    if (chkLaunch.CanFocus) {
                        this.ActiveControl = chkLaunch;
                        chkLaunch.Focus();
                        ScreenReaderHelper.NotifyFocusChanged(chkLaunch);
                    } else if (btnNext.CanFocus) {
                        this.ActiveControl = btnNext;
                        btnNext.Focus();
                        ScreenReaderHelper.NotifyFocusChanged(btnNext);
                    }
                });
            }
        };
        bw.RunWorkerAsync();
    }
}
