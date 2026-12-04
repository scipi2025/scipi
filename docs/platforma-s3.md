# Platforma: configurare Amazon S3

Videoclipurile și fișierele din platformă (Admin → **Platformă e-learning**) se încarcă direct din browserul adminului în
un bucket S3 **privat**, în bucăți de 16 MB. Utilizatorii aprobați primesc linkuri temporare (6 ore) pentru redare sau
descărcare. Fișierele nu trec prin Vercel și nu sunt publice.

## 1. Bucket

AWS Console → S3 → **Create bucket**

- Name: de exemplu `scipi-platform`
- Region: `eu-central-1` (Frankfurt)
- **Block all public access**: bifat (rămâne privat)
- Restul: implicit

## 2. CORS (obligatoriu pentru încărcarea din browser)

Bucket → **Permissions** → **Cross-origin resource sharing (CORS)** → Edit:

```json
[
  {
    "AllowedOrigins": ["https://scipi.ro", "https://www.scipi.ro", "http://localhost:3005"],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

## 3. Curățarea încărcărilor întrerupte

Bucket → **Management** → **Create lifecycle rule**:

- Name: `abort-incomplete-uploads`, scope: toate obiectele
- Bifează **Delete expired object delete markers or incomplete multipart uploads** → **Delete incomplete multipart uploads** după **3** zile

## 4. Utilizator IAM pentru aplicație

IAM → **Users** → **Create user** `scipi-platform-app` (fără acces la consolă) → **Add permissions** →
**Create inline policy** (JSON). Înlocuiește `scipi-platform` dacă bucketul are alt nume:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:AbortMultipartUpload",
        "s3:ListMultipartUploadParts"
      ],
      "Resource": "arn:aws:s3:::scipi-platform/*"
    }
  ]
}
```

Apoi: utilizatorul → **Security credentials** → **Create access key** → *Application running outside AWS*.

## 5. Variabile de mediu

În **Vercel → Project → Settings → Environment Variables** (Production și Preview):

| Variabilă | Valoare |
| --- | --- |
| `S3_BUCKET` | numele bucketului, de ex. `scipi-platform` |
| `S3_REGION` | `eu-central-1` |
| `S3_ACCESS_KEY_ID` | Access key ID de la pasul 4 |
| `S3_SECRET_ACCESS_KEY` | Secret access key de la pasul 4 |

Local se pun aceleași variabile în `.env.local` (fișierul nu se urcă pe git). `S3_ENDPOINT` se folosește doar pentru un
S3 local de test (SeaweedFS în Docker), nu în producție.

> Numele încep cu `S3_` și nu cu `AWS_`, pentru că Vercel rezervă variabilele `AWS_*`.

## 6. După deploy

Admin → **Platformă e-learning** → **Adaugă video**: se încarcă webinarul (`storage/platform/webinar-bun-venit.mp4`
local), cu titlurile și descrierile RO/EN. Fereastra trebuie lăsată deschisă până la 100%.

## Costuri orientative (eu-central-1)

- Stocare: ~0,025 $/GB pe lună (webinarul are 0,4 GB)
- Trafic: primii 100 GB/lună gratuit (la nivel de cont AWS), apoi ~0,09 $/GB
