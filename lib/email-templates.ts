import { countryName } from './countries';
import { specialtyLabel } from './medical-specialties';
import { siteUrl } from './site-url';

/**
 * Transactional e-mail templates (RO / EN). Each returns { subject, html, text } for sendEmail().
 * The HTML uses tables and inline styles only, so it renders the same in Gmail, Outlook and Yahoo.
 * Every value that comes from users is HTML-escaped when the blocks are rendered.
 */
export type EmailLanguage = 'ro' | 'en';

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

/** E-mail language for a stored value (anything other than "en" is Romanian). */
export function emailLanguage(value: string | null | undefined): EmailLanguage {
  return value === 'en' ? 'en' : 'ro';
}

const SECRETARIAT_EMAIL = 'secretariat.scipi@gmail.com';
const FONT = 'Arial, Helvetica, sans-serif';
const COLOR = {
  page: '#eef2f7',
  header: '#1e2a4a',
  tagline: '#c9d4ee',
  text: '#1f2937',
  heading: '#111827',
  muted: '#6b7280',
  border: '#e5e7eb',
  footer: '#f8fafc',
  accent: '#2563eb',
};

const COPY = {
  ro: {
    platform: 'Platforma e-learning SCIPI',
    society: 'Societatea pentru Cercetare și Inovare în Patologii Infecțioase (SCIPI)',
    regards: 'Cu stimă,',
    team: 'Echipa SCIPI',
    contact: 'Întrebări? Scrie-ne la',
    fallbackLink: 'Dacă butonul nu funcționează, copiază acest link în browser:',
    greeting: (name: string) => (name ? `Bună ziua, ${name},` : 'Bună ziua,'),
  },
  en: {
    platform: 'SRIID e-learning platform',
    society: 'Society for Research and Innovation in Infectious Diseases (SRIID)',
    regards: 'Kind regards,',
    team: 'The SRIID team',
    contact: 'Questions? Write to us at',
    fallbackLink: 'If the button does not work, copy this link into your browser:',
    greeting: (name: string) => (name ? `Dear ${name},` : 'Hello,'),
  },
} as const;

type Block =
  | { type: 'paragraph'; text: string }
  | { type: 'note'; text: string }
  | { type: 'button'; label: string; url: string }
  | { type: 'link'; intro: string; url: string }
  | { type: 'details'; rows: { label: string; value: string; href?: string }[] };

interface Layout {
  lang: EmailLanguage;
  site: string;
  subject: string;
  /** inbox preview text */
  preheader: string;
  /** small text under the logo */
  tagline: string;
  heading: string;
  blocks: Block[];
  /** "Cu stimă, Echipa SCIPI" at the end (not for notifications to the team itself) */
  signature?: boolean;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const multiline = (value: string) => escapeHtml(value).replace(/\r?\n/g, '<br>');

/** Collapse whitespace and line breaks (user values used in subjects and single-line fields). */
const oneLine = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim();

/**
 * First name for the greeting. Left out when it looks like a link or an address, so the
 * sign-up form cannot be used to e-mail arbitrary links to someone else's address.
 */
function greetingName(firstName: string) {
  const name = oneLine(firstName);
  return /(:\/\/|www\.|@|\.[a-z]{2,}\b)/i.test(name) ? '' : name;
}

function renderBlock(block: Block): string {
  switch (block.type) {
    case 'paragraph':
      return `<p style="margin:0 0 16px;">${multiline(block.text)}</p>`;
    case 'note':
      return `<p style="margin:0 0 16px;font-size:13px;line-height:20px;color:${COLOR.muted};">${multiline(block.text)}</p>`;
    case 'button':
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td align="center" style="padding:8px 0 24px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0">
<tr><td align="center" bgcolor="${COLOR.accent}" style="background-color:${COLOR.accent};border-radius:6px;">
<a href="${escapeHtml(block.url)}" target="_blank" style="display:inline-block;padding:13px 28px;border:1px solid ${COLOR.accent};border-radius:6px;font-family:${FONT};font-size:16px;line-height:20px;font-weight:bold;color:#ffffff;text-decoration:none;">${escapeHtml(block.label)}</a>
</td></tr>
</table>
</td></tr>
</table>`;
    case 'link':
      return `<p style="margin:0 0 16px;font-size:13px;line-height:20px;color:${COLOR.muted};">${escapeHtml(block.intro)}<br><a href="${escapeHtml(block.url)}" target="_blank" style="color:${COLOR.accent};text-decoration:underline;word-break:break-all;">${escapeHtml(block.url)}</a></p>`;
    case 'details': {
      const cell = `font-family:${FONT};font-size:14px;line-height:20px;border-bottom:1px solid ${COLOR.border};`;
      const rows = block.rows
        .map((row) => {
          const value = row.href
            ? `<a href="${escapeHtml(row.href)}" style="color:${COLOR.accent};text-decoration:underline;">${escapeHtml(row.value)}</a>`
            : escapeHtml(row.value);
          return `<tr>
<td valign="top" width="38%" style="${cell}padding:8px 12px 8px 0;color:${COLOR.muted};">${escapeHtml(row.label)}</td>
<td valign="top" style="${cell}padding:8px 0;color:${COLOR.text};word-break:break-word;">${value}</td>
</tr>`;
        })
        .join('\n');
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;border-top:1px solid ${COLOR.border};">
${rows}
</table>
<p style="margin:0 0 16px;line-height:8px;font-size:8px;">&nbsp;</p>`;
    }
  }
}

function blockText(block: Block): string {
  switch (block.type) {
    case 'paragraph':
    case 'note':
      return block.text;
    case 'button':
      return `${block.label}:\n${block.url}`;
    case 'link':
      return '';
    case 'details':
      return block.rows.map((row) => `${row.label}: ${row.value}`).join('\n');
  }
}

function render(layout: Layout): EmailContent {
  const { lang, site, subject, preheader, tagline, heading, blocks, signature = true } = layout;
  const copy = COPY[lang];
  const host = (() => {
    try {
      return new URL(site).host;
    } catch {
      return site;
    }
  })();

  const html = `<!DOCTYPE html>
<html lang="${lang}" xmlns="http://www.w3.org/1999/xhtml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(subject)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
</head>
<body style="margin:0;padding:0;background-color:${COLOR.page};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLOR.page}" style="background-color:${COLOR.page};">
<tr>
<td align="center" style="padding:24px 12px;">
<!--[if mso]><table role="presentation" width="560" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:560px;background-color:#ffffff;border:1px solid ${COLOR.border};border-radius:8px;border-collapse:separate;">
<tr>
<td align="center" bgcolor="${COLOR.header}" style="background-color:${COLOR.header};padding:24px 24px 18px;border-radius:8px 8px 0 0;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0">
<tr><td align="center" bgcolor="#ffffff" style="background-color:#ffffff;border-radius:6px;padding:10px 16px;">
<a href="${escapeHtml(site)}" target="_blank" style="text-decoration:none;"><img src="${escapeHtml(`${site}/logo_no_bg.png`)}" width="180" height="61" alt="SCIPI" style="display:block;width:180px;max-width:180px;height:auto;border:0;outline:none;text-decoration:none;font-family:${FONT};font-size:24px;line-height:61px;font-weight:bold;color:${COLOR.header};"></a>
</td></tr>
</table>
<p style="margin:12px 0 0;font-family:${FONT};font-size:13px;line-height:18px;color:${COLOR.tagline};">${escapeHtml(tagline)}</p>
</td>
</tr>
<tr>
<td style="padding:32px 32px 16px;font-family:${FONT};font-size:15px;line-height:24px;color:${COLOR.text};">
<h1 style="margin:0 0 20px;font-family:${FONT};font-size:22px;line-height:30px;font-weight:bold;color:${COLOR.heading};">${escapeHtml(heading)}</h1>
${blocks.map(renderBlock).join('\n')}
${signature ? `<p style="margin:8px 0 16px;">${escapeHtml(copy.regards)}<br>${escapeHtml(copy.team)}</p>` : ''}
</td>
</tr>
<tr>
<td bgcolor="${COLOR.footer}" style="background-color:${COLOR.footer};border-top:1px solid ${COLOR.border};border-radius:0 0 8px 8px;padding:20px 32px;font-family:${FONT};font-size:12px;line-height:18px;color:${COLOR.muted};">
${escapeHtml(copy.society)}<br>
${escapeHtml(copy.contact)} <a href="mailto:${SECRETARIAT_EMAIL}" style="color:${COLOR.accent};text-decoration:underline;">${SECRETARIAT_EMAIL}</a> &middot; <a href="${escapeHtml(site)}" target="_blank" style="color:${COLOR.accent};text-decoration:underline;">${escapeHtml(host)}</a>
</td>
</tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td>
</tr>
</table>
</body>
</html>`;

  const text = [
    heading,
    ...blocks.map(blockText).filter(Boolean),
    ...(signature ? [`${copy.regards}\n${copy.team}`] : []),
    `--\n${copy.society}\n${SECRETARIAT_EMAIL} · ${site}`,
  ].join('\n\n');

  return { subject, html, text };
}

const bucharestTime = new Intl.DateTimeFormat('ro-RO', {
  timeZone: 'Europe/Bucharest',
  dateStyle: 'long',
  timeStyle: 'short',
});

/** "60 de minute" / "72 de ore" / "60 minutes" / "72 hours" until the given moment. */
function validity(expiresAt: Date, lang: EmailLanguage) {
  const minutes = Math.max(1, Math.round((expiresAt.getTime() - Date.now()) / 60_000));
  const [count, unit] = minutes >= 120 ? [Math.round(minutes / 60), 'hour'] : [minutes, 'minute'];

  if (lang === 'en') return `${count} ${unit}${count === 1 ? '' : 's'}`;
  const [singular, plural] = unit === 'hour' ? ['oră', 'ore'] : ['minut', 'minute'];
  if (count === 1) return `1 ${singular}`;
  const rest = count % 100;
  return `${count} ${rest === 0 || rest >= 20 ? 'de ' : ''}${plural}`;
}

/** Sent to the user right after sign-up. */
export function registrationReceived(
  user: { firstName: string },
  lang: EmailLanguage,
  site: string = siteUrl()
): EmailContent {
  const copy = COPY[lang];
  const greeting = copy.greeting(greetingName(user.firstName));

  if (lang === 'en') {
    return render({
      lang,
      site,
      subject: `We have received your account request – ${copy.platform}`,
      preheader: 'Your account will be verified by the SRIID team before access is granted.',
      tagline: copy.platform,
      heading: 'Thank you for registering!',
      blocks: [
        { type: 'paragraph', text: greeting },
        {
          type: 'paragraph',
          text: 'Thank you for creating an account on the SRIID e-learning platform. We have received your account request.',
        },
        {
          type: 'paragraph',
          text: 'Before access is granted, your account will be verified by the SRIID team. We may ask you for additional information to confirm your status as a healthcare professional.',
        },
        {
          type: 'paragraph',
          text: 'You will receive another email as soon as your account is approved. You will then be able to log in with the email address and password you chose when registering.',
        },
        {
          type: 'note',
          text: `If you did not create this account, you can ignore this message or write to us at ${SECRETARIAT_EMAIL}.`,
        },
      ],
    });
  }

  return render({
    lang,
    site,
    subject: `Am primit cererea ta de cont – ${copy.platform}`,
    preheader: 'Contul tău va fi verificat de echipa SCIPI înainte de acordarea accesului.',
    tagline: copy.platform,
    heading: 'Mulțumim pentru înregistrare!',
    blocks: [
      { type: 'paragraph', text: greeting },
      {
        type: 'paragraph',
        text: 'Îți mulțumim că ți-ai creat un cont în Platforma e-learning SCIPI. Am primit cererea ta de cont.',
      },
      {
        type: 'paragraph',
        text: 'Înainte de acordarea accesului, contul tău va fi verificat de echipa SCIPI. Pentru a confirma statutul de profesionist în domeniul sănătății, este posibil să îți solicităm informații suplimentare.',
      },
      {
        type: 'paragraph',
        text: 'Vei primi un alt email în momentul în care contul tău este aprobat. După aprobare te vei putea autentifica cu adresa de email și parola alese la înregistrare.',
      },
      {
        type: 'note',
        text: `Dacă nu tu ai creat acest cont, poți ignora acest mesaj sau ne poți scrie la ${SECRETARIAT_EMAIL}.`,
      },
    ],
  });
}

/** Sent to the SCIPI team (Romanian) for every new sign-up. */
export function adminNewRegistration(
  user: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
    institution: string | null;
    country: string | null;
    specialty: string | null;
    specialtyOther: string | null;
    healthProfessional: boolean;
    createdAt: Date;
  },
  site: string = siteUrl()
): EmailContent {
  const name = oneLine(`${user.firstName} ${user.lastName}`);

  return render({
    lang: 'ro',
    site,
    subject: `Cont nou de aprobat: ${name}`,
    preheader: `${name} (${user.email}) și-a creat un cont în Platforma e-learning SCIPI.`,
    tagline: COPY.ro.platform,
    heading: 'Cont nou de aprobat',
    signature: false,
    blocks: [
      {
        type: 'paragraph',
        text: `${name} și-a creat un cont în Platforma e-learning SCIPI. Contul rămâne în așteptare până când un administrator îl aprobă.`,
      },
      {
        type: 'details',
        rows: [
          { label: 'Nume', value: name },
          { label: 'Email', value: user.email, href: `mailto:${user.email}` },
          { label: 'Telefon', value: oneLine(user.phone) || '—' },
          { label: 'Instituție', value: oneLine(user.institution) || '—' },
          { label: 'Țara', value: countryName(user.country, 'ro') || '—' },
          { label: 'Specialitate', value: oneLine(specialtyLabel(user.specialty, user.specialtyOther, 'ro')) || '—' },
          {
            label: 'Profesionist în sănătate',
            value: user.healthProfessional ? 'Da, declarat la înscriere' : 'Nedeclarat',
          },
          { label: 'Înregistrat', value: bucharestTime.format(user.createdAt) },
        ],
      },
      { type: 'button', label: 'Vezi cererile de cont', url: `${site}/admin/users` },
      {
        type: 'note',
        text: 'Contul se aprobă din Admin → Utilizatori Platformă; după aprobare, utilizatorul primește automat un email. Poți răspunde direct la acest email pentru a-i scrie utilizatorului, de exemplu pentru a-i cere informații suplimentare.',
      },
    ],
  });
}

/** Sent to the user when an admin approves the account. */
export function accountApproved(
  user: { firstName: string },
  lang: EmailLanguage,
  site: string = siteUrl()
): EmailContent {
  const copy = COPY[lang];
  const greeting = copy.greeting(greetingName(user.firstName));
  // ?lang=en: the login page opens in the language of the e-mail, also on a new device
  const loginUrl = `${site}/login?next=/platform${lang === 'en' ? '&lang=en' : ''}`;

  if (lang === 'en') {
    return render({
      lang,
      site,
      subject: `Your account has been approved – ${copy.platform}`,
      preheader: 'You can now log in to the SRIID e-learning platform.',
      tagline: copy.platform,
      heading: 'Your account has been approved',
      blocks: [
        { type: 'paragraph', text: greeting },
        {
          type: 'paragraph',
          text: 'Good news: your account on the SRIID e-learning platform has been approved. You can now log in with the email address and password you chose when registering.',
        },
        { type: 'paragraph', text: 'On the platform you will find video recordings and educational materials.' },
        { type: 'button', label: 'Go to the platform', url: loginUrl },
        {
          type: 'note',
          text: 'Forgot your password? You can reset it at any time from the login page, using the “Forgot your password?” link.',
        },
      ],
    });
  }

  return render({
    lang,
    site,
    subject: `Contul tău a fost aprobat – ${copy.platform}`,
    preheader: 'Te poți autentifica acum în Platforma e-learning SCIPI.',
    tagline: copy.platform,
    heading: 'Contul tău a fost aprobat',
    blocks: [
      { type: 'paragraph', text: greeting },
      {
        type: 'paragraph',
        text: 'Vești bune: contul tău din Platforma e-learning SCIPI a fost aprobat. Te poți autentifica acum cu adresa de email și parola alese la înregistrare.',
      },
      { type: 'paragraph', text: 'În platformă găsești înregistrări video și materiale educaționale.' },
      { type: 'button', label: 'Intră în platformă', url: loginUrl },
      {
        type: 'note',
        text: 'Ai uitat parola? O poți reseta oricând din pagina de autentificare, cu linkul „Ai uitat parola?”.',
      },
    ],
  });
}

/**
 * Password reset link. byAdmin: the link was generated by the SCIPI team at the user's request.
 * account "admin": the reset is for an admin account of the site (those e-mails are in Romanian).
 */
export function passwordReset(
  options: { firstName: string; url: string; expiresAt: Date; byAdmin: boolean; account?: 'user' | 'admin' },
  lang: EmailLanguage,
  site: string = siteUrl()
): EmailContent {
  const { firstName, url, expiresAt, byAdmin, account = 'user' } = options;
  const copy = COPY[lang];
  const greeting = copy.greeting(greetingName(firstName));
  const valid = validity(expiresAt, lang);

  if (lang === 'en') {
    return render({
      lang,
      site,
      subject: `Reset your password – ${copy.platform}`,
      preheader: `The link to set a new password is valid for ${valid}.`,
      tagline: copy.platform,
      heading: 'Reset your password',
      blocks: [
        { type: 'paragraph', text: greeting },
        {
          type: 'paragraph',
          text: byAdmin
            ? 'At your request, the SRIID team has generated a link to reset the password for your account on the SRIID e-learning platform. Click the button below to choose a new password.'
            : 'We received a request to reset the password for your account on the SRIID e-learning platform. Click the button below to choose a new password.',
        },
        { type: 'button', label: 'Choose a new password', url },
        { type: 'paragraph', text: `The link is valid for ${valid} and can be used only once.` },
        {
          type: 'paragraph',
          text: byAdmin
            ? 'If you did not ask for this link, you can ignore this message: your password will remain unchanged.'
            : 'If you did not request a password reset, you can ignore this message: your password will remain unchanged.',
        },
        { type: 'link', intro: copy.fallbackLink, url },
      ],
    });
  }

  const forAdmin = account === 'admin';
  const where = forAdmin ? 'de administrator al site-ului SCIPI' : 'din Platforma e-learning SCIPI';

  return render({
    lang,
    site,
    subject: `Resetarea parolei – ${forAdmin ? 'Administrare site SCIPI' : copy.platform}`,
    preheader: `Linkul pentru setarea unei parole noi este valabil ${valid}.`,
    tagline: forAdmin ? 'Administrare site SCIPI' : copy.platform,
    heading: 'Resetarea parolei',
    blocks: [
      { type: 'paragraph', text: greeting },
      {
        type: 'paragraph',
        text: byAdmin
          ? `La solicitarea ta, echipa SCIPI a generat un link pentru resetarea parolei contului tău ${where}. Apasă butonul de mai jos pentru a alege o parolă nouă.`
          : `Am primit o cerere de resetare a parolei pentru contul tău ${where}. Apasă butonul de mai jos pentru a alege o parolă nouă.`,
      },
      { type: 'button', label: 'Alege o parolă nouă', url },
      { type: 'paragraph', text: `Linkul este valabil ${valid} și poate fi folosit o singură dată.` },
      {
        type: 'paragraph',
        text: byAdmin
          ? 'Dacă nu ai solicitat acest link, poți ignora acest mesaj: parola ta rămâne neschimbată.'
          : 'Dacă nu ai cerut resetarea parolei, poți ignora acest mesaj: parola ta rămâne neschimbată.',
      },
      { type: 'link', intro: copy.fallbackLink, url },
    ],
  });
}
