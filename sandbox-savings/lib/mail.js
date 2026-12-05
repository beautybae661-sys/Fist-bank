import { Resend } from 'resend';

export async function sendCodeEmail(to, code) {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: process.env.MAIL_FROM,
    to,
    subject: `${code} is your Sandbox Savings code`,
    html: `<div style="font-family:sans-serif;max-width:420px;margin:auto"><h2>Sandbox Savings</h2><p>Your sign-in code (practice bank, play money only):</p><p style="font-size:32px;letter-spacing:6px;font-weight:700">${code}</p><p>It expires in 10 minutes. If you didn’t ask for it, ignore this email.</p></div>`,
  });
  if (error) throw new Error('Could not send the email. Try again.');
}
