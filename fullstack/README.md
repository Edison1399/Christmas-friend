# Christmas Friend - Full Stack (React + NestJS + WhatsApp Business API)

One tap sends a secret scratch card to **everyone** on WhatsApp. The draw is done on the server, so nobody - not even the organiser - can see who got whom.

- `web/` - React app (Christmas theme): type `Name - WhatsApp number` per line, tap **Send cards to everyone on WhatsApp**.
- `server/` - NestJS API: does the secret draw (nobody gets their own name) and sends each person their card through Meta's **WhatsApp Cloud API** using an approved template with the scratch-card image and a "Scratch your card" button. Cards open the existing scratch-card page and are one-time view.

## 1. Meta setup (one time, free)

1. Go to https://developers.facebook.com and log in with your Facebook account. Create an app (type: **Business**) and add the **WhatsApp** product.
2. In **WhatsApp > API Setup** you get a free **test number** plus a temporary access token, a **Phone number ID** and a WhatsApp Business Account ID. Add the recipients' numbers as verified test recipients (test number can message up to 5 numbers for free).
3. For real use with more people: in the same page, **add your own phone number** (a number that can receive an SMS/call code; do NOT use a number you need inside the WhatsApp app - it moves to the API), and add a payment method in **WhatsApp Manager > Billing**. India price per delivered template message: about **₹0.12 (utility)** or **₹0.86 (marketing)**, + GST - Meta decides the category when the template is reviewed.
4. Create the message template in **WhatsApp Manager > Message templates > Create**:
   - Name: `christmas_friend_card`
   - Category: Utility (Meta may reclassify it as Marketing - that is fine, it only changes the price)
   - Header: **Image** - upload the scratch-card artwork (`../project/og-image.png`)
   - Body: `🎄 Hello {{1}}! Your Christmas Friend scratch card is ready. Tap the button below to scratch it and reveal your Christmas Friend. It can be viewed only once - after you reveal it, the card becomes invalid.`
   - Button: **Visit website** (dynamic URL): `https://edison1399.github.io/Christmas-friend/card.html#{{1}}`
   - Submit and wait for approval (usually minutes to a few hours).
5. Create a **permanent access token**: Meta Business Settings > Users > System Users > add an Admin system user > Add Assets > Apps > your app > Full control > Generate token with the `whatsapp_business_messaging` permission.

## 2. Run the server

```bash
cd server
cp .env.example .env   # fill in WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID
npm install
npm run build
npm start              # listens on PORT (default 3000)
```

Free hosting idea: deploy this `server` folder to **Render** (free web service) from this GitHub repo and set the same environment variables there.

## 3. Run the web app

```bash
cd web
npm install
npm run dev            # dev server proxies /api to localhost:3000
# production: npm run build, then serve dist/ anywhere (e.g. GitHub Pages)
# and set VITE_API_BASE to your server URL before building.
```

## API

`POST /api/send-cards`
```json
{ "people": [ { "name": "Anita", "phone": "919876543210" }, { "name": "Rahul", "phone": "919876543211" }, { "name": "Priya", "phone": "919876543212" } ] }
```
Returns per-person delivery results (recipient names only - never the draw). If `APP_SECRET` is set in the server env, send it as the `x-app-secret` header.
