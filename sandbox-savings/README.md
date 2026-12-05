# Sandbox Savings (practice bank, play money only)

Next.js + Firestore + Resend. UI is `public/index.html`; API is `app/api/[action]/route.js`.

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in
3. `npm run dev`
4. Deploy on Vercel, add the same 4 env vars, then add your domain
5. Resend: add your domain, set the DNS records it shows, then use an address on it in MAIL_FROM
