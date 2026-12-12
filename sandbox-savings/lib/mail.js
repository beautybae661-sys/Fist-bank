import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendCodeEmail(to, code, purpose = 'signup') {
  const subject = purpose === 'reset'
    ? `${code} is your Sandbox Savings verification code`
    : `${code} is your Sandbox Savings verification code`;
  const intro = purpose === 'reset'
    ? 'Use this code to continue resetting your password:'
    : 'Use this code to finish setting up your account:';
  const { error } = await resend.emails.send({
    from: `Sandbox Savings <${process.env.MAIL_FROM_ADDRESS}>`,
    to: [to],
    subject,
    html: `<div style="font-family:sans-serif;max-width:420px;margin:auto"><h2>Sandbox Savings</h2><p>${intro}</p><p style="font-size:32px;letter-spacing:6px;font-weight:700">${code}</p><p>This is a practice app (play money only). It expires in 10 minutes. If you didn\u2019t request this, you can ignore this email.</p></div>`,
  });
  if (error) {
    console.error(error);
    throw new Error('Could not send the email. Try again.');
  }
}

export async function sendAccountNumberEmail(to, acct) {
  const { error } = await resend.emails.send({
    from: `Sandbox Savings <${process.env.MAIL_FROM_ADDRESS}>`,
    to: [to],
    subject: 'Your Sandbox Savings account details',
    html: `<div style="font-family:sans-serif;max-width:420px;margin:auto"><h2>Sandbox Savings</h2><p>Here\u2019s the reference number on file for your practice account:</p><p style="font-size:28px;letter-spacing:2px;font-weight:700">${acct}</p><p>This is a practice app (play money only). If you didn\u2019t request this, you can ignore this email.</p></div>`,
  });
  if (error) {
    console.error(error);
    throw new Error('Could not send the email. Try again.');
  }
}
