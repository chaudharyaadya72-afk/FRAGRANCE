# Veloura Demo Fragrance Store

Veloura is a fictional fragrance ecommerce website created for a practice assignment. It does not accept real payments or create real purchases.

## What works

- Responsive product collection, product pages, cart, checkout, and thank-you page
- Server-validated test orders through a Vercel Function
- Automatic order rows in a styled Google Sheet
- Store notification email and customer confirmation email through Gmail
- Credentials stored only as deployment environment variables

## Local commands

```text
npm run build
npm test
npm run preview
```

The static website is generated in `dist`. The order endpoint is `api/orders.js` and runs on Vercel, not in the static local preview.

## Google setup

1. Create a Google Cloud service account and enable the Google Sheets API for its project.
2. Create or choose the assignment spreadsheet.
3. Share that spreadsheet with the service account's `client_email` as **Editor**.
4. Copy only the spreadsheet ID from the Sheet URL.
5. In the sender Gmail account, enable 2-Step Verification and generate a Google App Password for Mail.

Do not paste a private key or App Password into source files, GitHub, online converters, or chat. If a key has been exposed, delete it and create a new one.

## Vercel environment variables

Add these six variables in **Vercel → Project → Settings → Environment Variables** for Production, Preview, and Development:

| Name | Value |
| --- | --- |
| `GOOGLE_SHEET_ID` | Spreadsheet ID from the Google Sheet URL |
| `GOOGLE_CLIENT_EMAIL` | Service account `client_email` |
| `GOOGLE_PRIVATE_KEY` | Service account `private_key`, including the BEGIN/END lines |
| `GMAIL_USER` | Gmail account that sends confirmations |
| `GMAIL_APP_PASSWORD` | 16-character Google App Password |
| `ORDER_NOTIFICATION_EMAIL` | Email address that should receive store order notices |

After adding or changing variables, redeploy the latest Vercel deployment. Submit only fictional test customer details. On the first test order, the server creates and formats an `Orders` tab automatically.

## Deployment

Import the GitHub repository into Vercel. Vercel reads `vercel.json`, runs `npm run build`, serves `dist`, and deploys `/api/orders` as a server function. No paid email service is required for this assignment; Gmail sends the two demo messages using the App Password.
