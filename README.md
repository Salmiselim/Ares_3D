# ARES 3D Studio — Website

Single-page shopfront for ARES 3D Studio. No backend — customer orders are
delivered straight to your inbox using EmailJS.

---

## 1 · Run it locally

```powershell
npm install
npm start
```

Then open http://localhost:4200 in your browser. The page hot-reloads when
you edit any file.

---

## 2 · Add your real logo

Save the ARES 3D Studio logo image as **`public/logo.png`**.
That's the only thing you need to do — the site automatically uses it in
the header and as the favicon. While the file is missing, a stylised
spartan helmet placeholder is shown instead.

> Tip: a square image around 200×200 px or bigger looks best.

---

## 3 · Edit your products

Open **`src/app/products.ts`**. Each product is a block like this:

```ts
{
  id: 'keychain',
  name: 'Custom Keychain',
  price: 15,
  description: 'Personalised 3D-printed keychain…',
  badge: 'Best seller',   // optional
}
```

To add a product, copy a block and change the fields. To remove one, delete
its block. To use a real photo, drop it into `public/` (for example
`public/keychain.jpg`) and add `image: 'keychain.jpg'` to the block.

---

## 4 · Wire up the order email (~5 minutes, one time)

Orders are sent through **EmailJS** with a fully designed HTML template
(ARES logo, brand colours, customer + order details). The ready-made
template is in [`email-template.html`](email-template.html) — you paste
it into the EmailJS dashboard once.

### 4a · Create the EmailJS account & connect Gmail

1. Sign up at https://dashboard.emailjs.com/sign-up (free, no credit card).
2. **Email Services** → *Add New Service* → choose **Gmail** → connect
   `aresstudio26@gmail.com` → save. **Copy the Service ID.**

### 4b · Host the logo so the email can show it

Pick whichever is easiest:
- **Easiest:** drag-and-drop `logo.jpg` onto https://imgbb.com → copy the
  "Direct link".
- **Once your site is deployed**, use `https://YOUR-SITE.netlify.app/logo.jpg`.

Save this URL — you'll paste it in the next step.

### 4c · Create the template

1. **Email Templates** → *Create New Template*.
2. Up top, set:
   - **Subject:** `New order — {{product_name}} × {{quantity}} ({{total}})`
   - **To Email:** `aresstudio26@gmail.com`
   - **From Name:** `ARES 3D Studio — Website Orders`
3. In the "Content" area, click the **`</>` Code editor** toggle in the
   editor's top-right.
4. Delete what's there, then open
   [`email-template.html`](email-template.html) from this project, copy
   **all** its contents, and paste it in.
5. Use Ctrl+F in the editor to find `LOGO_URL_PLACEHOLDER` and replace it
   with the logo URL from step 4b.
6. Click **Save**. **Copy the Template ID** from the URL bar.
7. Hit **Test it** — confirm the email looks good in your inbox.

### 4d · Get the public key & paste all three

1. **Account → General** → copy the **Public Key**.
2. Open [`src/app/email.config.ts`](src/app/email.config.ts) and paste all
   three values:

   ```ts
   publicKey: 'paste public key',
   serviceId: 'paste service id',
   templateId: 'paste template id',
   ```

Save. Place a real test order from the site — you should receive the
designed HTML email seconds later.

> Free plan: 200 orders / month. Until all three keys are pasted, the form
> shows a friendly error directing customers to your Instagram.

---

## 5 · Publish it to the web (free)

Easiest path: **Netlify drop**.

```powershell
npm run build
```

This produces a `dist/ARES_3D/browser/` folder. Drag-and-drop that folder
onto https://app.netlify.com/drop and you'll get a live URL in seconds.
Other free hosts that work the same way: Vercel, Cloudflare Pages, GitHub
Pages.

---

## What's where

| File                            | What it controls                  |
| ------------------------------- | --------------------------------- |
| `src/app/products.ts`           | Product list (name, price, image) |
| `src/app/email.config.ts`       | EmailJS keys                      |
| `src/app/app.html`              | Page layout                       |
| `src/app/app.css`               | Page styling                      |
| `src/styles.css`                | Brand colours & fonts             |
| `public/logo.png`               | Your logo (you provide)           |

---

## Brand colours used

- Teal  `#0F7373` (dark `#095454`)
- Orange `#F2A93B` (dark `#D88E1F`)
- Cream  `#FFFAF0`

Change them once in `src/styles.css` (top of file) and the whole site updates.
