import * as BrevoNS from '@getbrevo/brevo';

const Brevo = BrevoNS.default || BrevoNS;
const TransactionalEmailsApi = Brevo.TransactionalEmailsApi;
const TransactionalEmailsApiApiKeys = Brevo.TransactionalEmailsApiApiKeys;
const SendSmtpEmail = Brevo.SendSmtpEmail;

export async function sendCodeEmail(to, code) {
  if (!TransactionalEmailsApi) {
    console.error('Brevo module shape:', Object.keys(Brevo || {}));
    throw new Error('Could not send the email. Try again.');
  }
  const api = new TransactionalEmailsApi();
  api.setApiKey(TransactionalEmailsApiApiKeys.apiKey, process.env.BREVO_API_KEY);

  const email = new SendSmtpEmail();
  email.sender = { email: process.env.MAIL_FROM_ADDRESS, name: 'Kekepe Bank' };
  email.to = [{ email: to }];
  email.subject = `${code} is your Kekepe Bank code`;
  email.htmlContent = `<div style="font-family:sans-serif;max-width:420px;margin:auto"><h2>Kekepe Bank</h2><p>Your sign-in code (practice bank, play money only):</p><p style="font-size:32px;letter-spacing:6px;font-weight:700">${code}</p><p>It expires in 10 minutes. If you didn\u2019t ask for it, ignore this email.</p></div>`;

  try {
    await api.sendTransacEmail(email);
  } catch (err) {
    console.error(err?.response?.body || err);
    throw new Error('Could not send the email. Try again.');
  }
}
