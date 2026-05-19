/* ============================================
   ARES 3D Studio — Order email configuration (EmailJS)
   --------------------------------------------
   Orders are delivered to your inbox via EmailJS, using a custom
   HTML email template with the ARES logo and brand colors.

   ONE-TIME SETUP — see email-template.html in the project root for the
   ready-made template you paste into EmailJS, and README.md for the full
   click-by-click guide.

   Quick summary:
     1. Sign up at https://dashboard.emailjs.com/sign-up
     2. Connect your Gmail (aresstudio26@gmail.com) → copy SERVICE ID
     3. Create a template, paste the HTML from email-template.html
        (toggle the "Code editor" button first), set To = aresstudio26@gmail.com,
        set Subject = New order — {{product_name}} × {{quantity}}
        → copy TEMPLATE ID
     4. Account → General → copy PUBLIC KEY
     5. Paste all three below and save.

   (Your old Web3Forms access key, in case you want to revert:
    92c6e622-a0e1-4b05-a141-a9e5ec804ab1 — see git history for the old config.)
   ============================================ */

export const EMAIL_CONFIG = {
  publicKey: 'AB-L1A-5tlz2C3L3z',
  serviceId: 'service_c4812lw',
  templateId: 'template_akne6ps',
  toEmail: 'aresstudio26@gmail.com',
};

export const isEmailConfigured = (): boolean =>
  !EMAIL_CONFIG.publicKey.startsWith('YOUR_') &&
  !EMAIL_CONFIG.serviceId.startsWith('YOUR_') &&
  !EMAIL_CONFIG.templateId.startsWith('YOUR_');
