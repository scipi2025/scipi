"use client";

import { useCallback } from "react";
import { useLanguage } from "./language-context";

// Texts of the user platform (/platform). Account form labels come from language-context ("account.*").
const ro = {
  brand: "Platformă e-learning",
  "nav.home": "Acasă",
  "nav.profile": "Date personale",
  "nav.membership": "Membru SCIPI",
  "nav.videos": "Video",
  "nav.files": "Fișiere",
  "nav.partners": "Materiale parteneri",
  "nav.backToSite": "Înapoi la site",
  "nav.backToAdmin": "Înapoi la admin",
  "nav.logout": "Deconectare",

  "status.member": "Membru SCIPI",
  "status.nonMember": "Non-membru SCIPI",
  "status.expired": "Membru SCIPI · expirat",
  "status.validUntil": "valabil până la",

  "home.welcome": "Bun venit",
  "home.subtitle":
    "Contul tău în platforma e-learning SCIPI: înregistrări video, fișiere, materiale de la parteneri și datele tale de membru.",
  "home.profile": "Vezi și editează datele de la înregistrare. Abonare la newsletter.",
  "home.membership": "Tipul de membru și valabilitatea statutului.",
  "home.membershipNone": "Nu ești încă membru. Află cum te poți înscrie.",
  "home.videos": "înregistrări disponibile",
  "home.video1": "înregistrare disponibilă",
  "home.files": "fișiere disponibile",
  "home.file1": "fișier disponibil",
  "home.partners": "materiale disponibile",
  "home.partner1": "material disponibil",
  "home.open": "Deschide",
  adminPreview:
    "Vizualizezi platforma ca administrator. Datele personale și statutul de membru apar doar în conturile de utilizator.",

  "profile.subtitle": "Datele introduse la crearea contului.",
  "profile.edit": "Editează",
  "profile.save": "Salvează",
  "profile.cancel": "Renunță",
  "profile.saved": "Datele au fost actualizate.",
  "profile.emailNote": "Emailul este folosit la autentificare și nu poate fi modificat aici. Pentru schimbare, contactează-ne.",
  "profile.created": "Cont creat",
  "profile.healthProfessional": "Profesionist în domeniul sănătății",
  "profile.declared": "Declarat la înregistrare",
  "profile.missing": "Completează datele lipsă (țara, instituția și specialitatea) folosind butonul Editează.",

  "newsletter.title": "Newsletter",
  "newsletter.on": "Ești abonat la newsletterul SCIPI.",
  "newsletter.off": "Nu ești abonat. Abonează-te ca să primești noutăți despre evenimente și materiale noi.",
  "newsletter.subscribe": "Abonează-te la newsletter",
  "newsletter.unsubscribe": "Dezabonează-te",

  "password.title": "Schimbă parola",
  "password.current": "Parola actuală",
  "password.new": "Parola nouă",
  "password.confirm": "Confirmă parola nouă",
  "password.submit": "Schimbă parola",
  "password.done": "Parola a fost schimbată. Celelalte dispozitive au fost deconectate.",
  "password.wrong_password": "Parola actuală nu este corectă.",
  "password.password_short": "Parola nouă trebuie să aibă minim 8 caractere.",
  "password.password_mismatch": "Parolele noi nu coincid.",

  "membership.subtitle": "Statutul tău de membru al societății.",
  "membership.activeTitle": "Ești membru SCIPI",
  "membership.type": "Tip membru",
  "membership.validUntil": "Valabil până la",
  "membership.noExpiry": "Fără dată de expirare",
  "membership.expiredTitle": "Statutul de membru a expirat",
  "membership.expiredText": "Pentru reînnoire, completează formularul de înscriere sau contactează-ne.",
  "membership.noneTitle": "Nu ești încă membru SCIPI",
  "membership.noneText":
    "Completează formularul de înscriere ca membru. După verificarea cererii, statutul tău va apărea aici.",
  "membership.apply": "Înscrie-te membru",
  "membership.renew": "Formular de înscriere",
  "membership.pending": "Ai trimis o cerere de înscriere pe",
  "membership.pendingSuffix": "Cererea este în curs de verificare.",
  "membership.note": "Statutul de membru este verificat și actualizat de echipa SCIPI.",

  "videos.subtitle": "Înregistrări disponibile exclusiv pentru utilizatorii aprobați.",
  "videos.empty": "Nu există încă înregistrări video.",
  "videos.duration": "Durată",
  "videos.error": "Videoul nu a putut fi încărcat. Reîncarcă pagina și încearcă din nou.",
  "videos.all": "Toate înregistrările",
  "videos.playing": "Se redă",

  "files.subtitle": "Documente și prezentări disponibile pentru utilizatorii aprobați.",
  "files.empty": "Nu există încă fișiere.",
  "files.open": "Deschide",
  "files.download": "Descarcă",

  "partners.subtitle": "Materiale puse la dispoziție de partenerii SCIPI: înregistrări, documente și linkuri utile.",
  "partners.empty": "Nu există încă materiale de la parteneri.",
  "partners.other": "Alți parteneri",
  "partners.website": "Website partener",
  "partners.play": "Redă",
  "partners.close": "Închide",
  "partners.openLink": "Deschide linkul",
} as const;

export type PlatformTextKey = keyof typeof ro;

const en: Record<PlatformTextKey, string> = {
  brand: "E-learning platform",
  "nav.home": "Home",
  "nav.profile": "Personal details",
  "nav.membership": "SRIID membership",
  "nav.videos": "Videos",
  "nav.files": "Files",
  "nav.partners": "Partner materials",
  "nav.backToSite": "Back to website",
  "nav.backToAdmin": "Back to admin",
  "nav.logout": "Log out",

  "status.member": "SRIID member",
  "status.nonMember": "Not a SRIID member",
  "status.expired": "SRIID member · expired",
  "status.validUntil": "valid until",

  "home.welcome": "Welcome",
  "home.subtitle":
    "Your account on the SRIID e-learning platform: video recordings, files, partner materials and your membership details.",
  "home.profile": "View and edit your registration details. Newsletter subscription.",
  "home.membership": "Your membership type and validity.",
  "home.membershipNone": "You are not a member yet. See how to join.",
  "home.videos": "recordings available",
  "home.video1": "recording available",
  "home.files": "files available",
  "home.file1": "file available",
  "home.partners": "materials available",
  "home.partner1": "material available",
  "home.open": "Open",
  adminPreview:
    "You are viewing the platform as an administrator. Personal details and membership status appear only in user accounts.",

  "profile.subtitle": "The details you entered when creating your account.",
  "profile.edit": "Edit",
  "profile.save": "Save",
  "profile.cancel": "Cancel",
  "profile.saved": "Your details have been updated.",
  "profile.emailNote": "Your email is used to log in and cannot be changed here. Contact us if you need to change it.",
  "profile.created": "Account created",
  "profile.healthProfessional": "Healthcare professional",
  "profile.declared": "Declared at registration",
  "profile.missing": "Please complete the missing details (country, institution and specialty) using the Edit button.",

  "newsletter.title": "Newsletter",
  "newsletter.on": "You are subscribed to the SRIID newsletter.",
  "newsletter.off": "You are not subscribed. Subscribe to receive news about events and new materials.",
  "newsletter.subscribe": "Subscribe to the newsletter",
  "newsletter.unsubscribe": "Unsubscribe",

  "password.title": "Change password",
  "password.current": "Current password",
  "password.new": "New password",
  "password.confirm": "Confirm new password",
  "password.submit": "Change password",
  "password.done": "Your password has been changed. Other devices have been logged out.",
  "password.wrong_password": "The current password is incorrect.",
  "password.password_short": "The new password must be at least 8 characters long.",
  "password.password_mismatch": "The new passwords do not match.",

  "membership.subtitle": "Your membership status in the society.",
  "membership.activeTitle": "You are a SRIID member",
  "membership.type": "Membership type",
  "membership.validUntil": "Valid until",
  "membership.noExpiry": "No expiry date",
  "membership.expiredTitle": "Your membership has expired",
  "membership.expiredText": "To renew it, fill in the membership application form or contact us.",
  "membership.noneTitle": "You are not a SRIID member yet",
  "membership.noneText":
    "Fill in the membership application form. Once your application has been reviewed, your status will appear here.",
  "membership.apply": "Become a member",
  "membership.renew": "Membership application form",
  "membership.pending": "You submitted a membership application on",
  "membership.pendingSuffix": "It is being reviewed.",
  "membership.note": "Membership status is verified and updated by the SRIID team.",

  "videos.subtitle": "Recordings available exclusively to approved users.",
  "videos.empty": "There are no video recordings yet.",
  "videos.duration": "Duration",
  "videos.error": "The video could not be loaded. Please reload the page and try again.",
  "videos.all": "All recordings",
  "videos.playing": "Now playing",

  "files.subtitle": "Documents and presentations available to approved users.",
  "files.empty": "There are no files yet.",
  "files.open": "Open",
  "files.download": "Download",

  "partners.subtitle": "Materials provided by SRIID partners: recordings, documents and useful links.",
  "partners.empty": "There are no partner materials yet.",
  "partners.other": "Other partners",
  "partners.website": "Partner website",
  "partners.play": "Play",
  "partners.close": "Close",
  "partners.openLink": "Open link",
};

const dictionaries = { ro, en } as const;

export function usePlatformText() {
  const { language, t } = useLanguage();
  const pt = useCallback((key: PlatformTextKey) => dictionaries[language][key] ?? key, [language]);
  return { pt, t, language };
}

/** "1 fișier disponibil", "5 fișiere disponibile", "20 de fișiere disponibile" (and the English equivalents). */
export function countLabel(count: number, one: string, many: string, language: "ro" | "en") {
  if (count === 1) return `1 ${one}`;
  const rest = count % 100;
  const de = language === "ro" && count !== 0 && (rest === 0 || rest >= 20) ? "de " : "";
  return `${count} ${de}${many}`;
}

/** Calendar day (memberUntil is stored at UTC midnight). */
export function formatDay(value: string | null | undefined, language: "ro" | "en") {
  if (!value) return "";
  return new Date(value).toLocaleDateString(language === "en" ? "en-GB" : "ro-RO", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
