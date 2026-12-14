import jwt from 'jsonwebtoken';
import Vendor from '@/models/Vendor';
import {connectDB} from '@/lib/mongodb';
import { cookies } from 'next/headers';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const COOKIE_NAME = 'pf_token';

/** Sign a JWT for a given user id + role ('admin' | 'vendor' | 'client') */
export function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (e) {
    return null;
  }
}

/** Set the auth cookie on a NextResponse-compatible cookies() call (route handlers) */
export async function setAuthCookie(token) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearAuthCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

/** Read + verify the current session from the request cookies (server components / route handlers) */
export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const session=verifyToken(token);if(session?.role==='vendor'){await connectDB();if(!await Vendor.exists({_id:session.id,status:'approved'}))return null;}return session;
}

export const AUTH_COOKIE_NAME = COOKIE_NAME;
