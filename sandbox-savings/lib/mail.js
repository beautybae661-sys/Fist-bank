import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

const SUBJECTS = {
  signup: (code) => `${code} is your Truist verification code`,
  reset: (code) => `${code} is your Truist password reset code`,
};

export async function sendCodeEmail(to, code, purpose = 'signup') {
  const subjectFn = SUBJECTS[purpose] || SUBJECTS.signup;
  const intro = purpose === 'reset'
    ? 'Your password reset code (practice bank, play money only):'
    : 'Your sign-in code (practice bank, play money only):';
  const { error } = await resend.emails.send({
    from: `Truist <${process.env.MAIL_FROM_ADDRESS}>`,
    to: [to],
    subject: subjectFn(code),
    html: `<div style="font-family:sans-serif;max-width:420px;margin:auto"><h2>Truist</h2><p>${intro}</p><p style="font-size:32px;letter-spacing:6px;font-weight:700">${code}</p><p>It expires in 10 minutes. If you didn\u2019t ask for it, ignore this email.</p></div>`,
  });
  if (error) {
    console.error(error);
    throw new Error('Could not send the email. Try again.');
  }
}

export async function sendAccountNumberEmail(to, acct) {
  const { error } = await resend.emails.send({
    from: `Truist <${process.env.MAIL_FROM_ADDRESS}>`,
    to: [to],
    subject: 'Your Truist account number',
    html: `<div style="font-family:sans-serif;max-width:420px;margin:auto"><h2>Truist</h2><p>Here\u2019s the account number on file (practice bank, play money only):</p><p style="font-size:28px;letter-spacing:2px;font-weight:700">${acct}</p><p>If you didn\u2019t ask for this, ignore this email.</p></div>`,
  });
  if (error) {
    console.error(error);
    throw new Error('Could not send the email. Try again.');
  }
}
