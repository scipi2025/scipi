# E-mailuri automate: configurare Resend

Site-ul trimite e-mailuri automate (confirmări de cont, resetări de parolă) prin **Resend**, de pe adresa
`noreply@scipi.ro`. Răspunsurile (Reply) ajung la `secretariat.scipi@gmail.com`.

Resend se configurează (cheia API în Vercel și domeniul **Verified**, pașii 1–5) **înainte** de publicarea pe scipi.ro a
versiunii cu e-mailuri: paginile de înregistrare și „Ai uitat parola?” le spun utilizatorilor că primesc un e-mail. Fără
cheia Resend site-ul **nu trimite e-mailuri**: înregistrarea, aprobarea și resetarea parolei din Admin merg în continuare,
doar că mesajele nu pleacă (vezi „Local, fără Resend” mai jos).

## Ce e-mailuri trimite site-ul

| E-mail | Când | Către | Limba |
| --- | --- | --- | --- |
| Confirmare înregistrare | imediat după crearea contului | utilizatorul | limba site-ului la înregistrare |
| Cont nou de aprobat | imediat după crearea contului | adresele din `ADMIN_NOTIFICATION_EMAILS` | română |
| Cont aprobat | când un admin apasă **Aprobă** (din „În așteptare” sau „Respinși”) | utilizatorul | limba aleasă la înregistrare |
| Resetare parolă | la **Ai uitat parola?** pe pagina de autentificare | titularul contului (utilizator sau administrator) | limba paginii; administratorii în română |
| Resetare parolă (din Admin) | când adminul apasă **Trimite link pe email** | utilizatorul | limba aleasă la înregistrare |

- Respingerea unui cont **nu** trimite e-mail.
- La „Cont nou de aprobat”, butonul Reply din e-mail răspunde direct utilizatorului (util pentru a-i cere informații
  suplimentare).
- Linkurile de resetare: **60 de minute** cele cerute din „Ai uitat parola?”, **72 de ore** cele generate din Admin. Un
  link se folosește o singură dată, iar un link nou îl anulează pe cel anterior; excepție: un link cerut din „Ai uitat
  parola?” nu anulează linkul generat din Admin. Pentru același cont se trimite cel mult un link „Ai uitat parola?” pe
  minut, 5 pe oră și 10 pe zi (linkurile generate din Admin nu intră în această limită).
- Codul din linkul de resetare stă după `#` (`/account/reset-password#token=...`): browserul nu îl trimite serverului,
  deci nu apare în loguri și nici în Admin → Trafic.
- Pagina „Ai uitat parola?” afișează același mesaj indiferent dacă adresa are cont sau nu (nu dezvăluie cine are cont).
- E-mailurile pe care le poate declanșa oricine, fără cont, au limite zilnice (ultimele 24 de ore), ca restul cotei
  zilnice Resend să rămână pentru aprobări și linkurile din Admin, chiar dacă cineva completează formularele automat:
  - **40** pentru înregistrări (confirmarea înregistrării și „Cont nou de aprobat”, adică 20 de conturi noi pe zi);
  - **20** de linkuri „Ai uitat parola?”. Conturile de administrator nu sunt oprite de această limită, doar de cea pe
    cont de mai sus.

  Limitele sunt separate, deci înregistrările automate nu blochează resetarea parolei. Peste limită aceste e-mailuri
  nu pleacă (pagina de înregistrare nu mai spune că a trimis un e-mail), iar în loguri apare
  `daily limit for self-service e-mails`. Se numără conturile create în ultimele 24 de ore, deci ștergerea din Admin a
  conturilor false eliberează imediat limita pentru înregistrări. Limitele se schimbă din `lib/email-budget.ts`.

## 1. Cont Resend

[resend.com](https://resend.com) → **Sign up** (de preferat cu adresa secretariatului, ca să rămână la societate).

Planul gratuit (la data scrierii: 3.000 de e-mailuri pe lună, maximum 100 pe zi, un domeniu) ajunge pentru volumul
actual. Limitele actuale: [resend.com/pricing](https://resend.com/pricing).

## 2. Domeniul scipi.ro

Resend → **Domains** → **Add domain**:

- Name: `scipi.ro`
- Region: `eu-west-1` (Ireland)

Resend afișează apoi înregistrările DNS de adăugat. Valorile se **copiază exact** din Resend (cheia DKIM este unică
pentru fiecare cont). Arată cam așa:

| Tip | Nume (Host) | Valoare | Prioritate |
| --- | --- | --- | --- |
| MX | `send` | `feedback-smtp.eu-west-1.amazonses.com` (din Resend) | 10 |
| TXT | `send` | `v=spf1 include:amazonses.com ~all` (din Resend) | |
| TXT | `resend._domainkey` | `p=MIGfMA0...` (cheia lungă din Resend) | |
| TXT | `_dmarc` | `v=DMARC1; p=none;` (recomandat) | |

Le adaugi în **Vercel → Domains → scipi.ro → DNS Records** → **Add**, câte una: la *Name* scrii doar partea din
coloana „Nume” (`send`, `resend._domainkey`, `_dmarc`), fără `.scipi.ro`.

- Înregistrările sunt pe subdomeniul `send` și pe `resend._domainkey`, deci nu afectează alte e-mailuri ale domeniului.
- Dacă există deja un TXT `_dmarc`, nu adăuga al doilea.
- Dacă DNS-ul pentru scipi.ro nu este administrat de Vercel (nameserverele nu sunt `ns1.vercel-dns.com` /
  `ns2.vercel-dns.com`), aceleași înregistrări se adaugă la furnizorul DNS al domeniului.

Apoi în Resend → **Domains** → `scipi.ro` → **Verify DNS Records** și aștepți starea **Verified** (de obicei câteva
minute, uneori până la câteva ore).

## 3. Cheia API

Resend → **API Keys** → **Create API Key**:

- Name: `scipi-site`
- Permission: **Sending access**
- Domain: `scipi.ro`

Cheia (începe cu `re_`) se afișează **o singură dată**: o copiezi direct în Vercel (pasul 4). Nu o trimite pe email
sau chat.

## 4. Variabile de mediu

În **Vercel → Project → Settings → Environment Variables** (Production și Preview):

| Variabilă | Valoare | Obligatorie |
| --- | --- | --- |
| `RESEND_API_KEY` | cheia de la pasul 3 (poate fi marcată *Sensitive*) | da |
| `NEXT_PUBLIC_APP_URL` | `https://scipi.ro` (adresa din linkurile e-mailurilor; doar la Production) | recomandat |
| `EMAIL_FROM` | `SCIPI <noreply@scipi.ro>` (aceasta este și valoarea implicită) | nu |
| `EMAIL_REPLY_TO` | `secretariat.scipi@gmail.com` (implicit) | nu |
| `ADMIN_NOTIFICATION_EMAILS` | cine primește „Cont nou de aprobat”, separate prin virgulă, de ex. `secretariat.scipi@gmail.com, alt.admin@exemplu.ro` (implicit `secretariat.scipi@gmail.com`) | nu |

Fără `NEXT_PUBLIC_APP_URL`, linkurile din e-mailuri folosesc adresa pe care a fost deschis site-ul (de exemplu
adresa unui deployment Preview).

Local se pun aceleași variabile în `.env.local` (fișierul nu se urcă pe git). Cu `RESEND_API_KEY` setat local,
e-mailurile pleacă **real**, la adresele reale. Serverul local rulează pe portul 3005: pentru linkuri corecte în
e-mailurile locale pune `NEXT_PUBLIC_APP_URL="http://localhost:3005"` în `.env.local`.

## 5. Redeploy

Variabilele noi se aplică doar deployment-urilor noi: **Vercel → Deployments** → ultimul deployment de Production →
**⋯** → **Redeploy**.

## 6. Verificare

1. Creează pe site un cont de test cu o adresă proprie: în câteva secunde ajung „Am primit cererea ta de cont” (la
   adresa contului) și „Cont nou de aprobat” (la `ADMIN_NOTIFICATION_EMAILS`).
2. Aprobă contul din Admin → **Utilizatori Platformă**: ajunge „Contul tău a fost aprobat”.
3. Pe pagina de autentificare → **Ai uitat parola?**: ajunge linkul de resetare.
4. Șterge contul de test din Admin.

Resend → **Emails** arată fiecare mesaj trimis și starea lui (Delivered, Bounced etc.). Dacă un e-mail nu ajunge:
Vercel → Project → **Logs**, caută `[email]` (de exemplu `Resend error 403 ... domain is not verified`).

Primele mesaje pot ajunge în Spam până când domeniul își face „reputația”; înregistrarea `_dmarc` ajută.

## Resetare parolă din Admin

Admin → **Utilizatori Platformă** → **Detalii** → **Resetare parolă**, pentru cazurile speciale (emailul nu ajunge,
utilizatorul nu are acces la căsuța de email):

- **Trimite link pe email**: generează linkul și îl trimite utilizatorului.
- **Generează link**: doar generează linkul; îl copiezi cu **Copiază** și îl trimiți pe WhatsApp, SMS sau alt email.

Linkul e valabil 72 de ore și se folosește o singură dată; un link nou generat din Admin îl anulează pe cel anterior,
dar un link cerut de utilizator din „Ai uitat parola?” nu îl anulează. După schimbarea parolei, contul este deconectat
de pe toate dispozitivele. Un cont neaprobat își poate schimba parola, dar intră în
platformă doar după aprobare.

## Local, fără Resend

Fără `RESEND_API_KEY`, în development fiecare e-mail se salvează ca fișier în `storage/dev-emails/`
(`<data-ora>-<subiect>.html`, se deschide în browser; destinatarul, subiectul și varianta text sunt într-un comentariu
la începutul fișierului), iar în terminalul serverului apare o linie cu destinatarul, subiectul și fișierul. Folderul
`storage/` nu se urcă pe git.

În producție, fără cheie, e-mailurile nu se trimit și în loguri apare eroarea `[email] RESEND_API_KEY is not set`.
