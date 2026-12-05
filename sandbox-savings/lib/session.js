import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const secret = () => new TextEncoder().encode(process.env.SESSION_SECRET);

export async function setSession(email) {
  const token = await new SignJWT({ email }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('7d').sign(secret());
  cookies().set('ss', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 604800 });
}
export async function getSession() {
  const c = cookies().get('ss');
  if (!c) return null;
  try { return (await jwtVerify(c.value, secret())).payload; } catch { return null; }
}
export const clearSession = () => cookies().delete('ss');
