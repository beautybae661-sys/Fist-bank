import SibApiV3Sdk from '@getbrevo/brevo';

export async function sendCodeEmail(to, code) {
  const api = new SibApiV3Sdk.TransactionalEmailsApi();
  api.setApiKey(SibApiV3Sdk.TransactionalEmailsApiApiKeys.apiKey, process.env.BREVO_API_KEY);

  const email = new SibApiV3Sdk.SendSmtpEmail();
  email.sender = { email: process.env.MAIL_FROM_ADDRESS, name: 'Truist Bank' };
  email.to = [{ email: to }];
  email.subject = `${code} is your Truist code`;
  email.htmlContent = `<div style="font-family:sans-serif;max-width:420px;margin:auto"><h2>Kekepe Bank</h2><p>Your sign-in code (practice bank, play money only):</p><p style="font-size:32px;letter-spacing:6px;font-weight:700">${code}</p><p>It expires in 10 minutes. If you didn\u2019t ask for it, ignore this email.</p></div>`;

  try {
    await api.sendTransacEmail(email);
  } catch (err) {
    console.error(err?.response?.body || err);
    throw new Error('Could not send the email. Try again.');
  }
}
