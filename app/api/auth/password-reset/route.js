import {minimumResetLength,validResetPassword} from '@/lib/passwordPolicy';
import {NextResponse} from 'next/server';
import {connectDB} from '@/lib/mongodb';
import {requestReset,completeReset} from '@/lib/resetPassword';
import {readMailConfig,resetBase,mailErrorMessage} from '@/lib/mailConfig';
export const runtime='nodejs';
export const maxDuration=60;
const generic={success:true,message:'If an eligible account exists, a reset email will be attempted. Check spam and wait at least one minute before retrying.'};
export async function POST(req){
 try{
  const b=await req.json();if(!['admin','client','vendor'].includes(b.role))return NextResponse.json({error:'Invalid request'},{status:400});
  await connectDB();
  if(b.token){if(!validResetPassword(b.role,b.password))return NextResponse.json({error:`Password must be at least ${minimumResetLength(b.role)} characters and at most 72 UTF-8 bytes.`},{status:400});if(!await completeReset(b.role,b.token,b.password))return NextResponse.json({error:'Invalid or expired reset link. Please request a new link.'},{status:400});return NextResponse.json({success:true,message:'Password changed. Sign in with your new password.'});}
  const email=String(b.email||'').trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return NextResponse.json({error:'Enter a valid email'},{status:400});
  // Validate global configuration for all requests; do not disclose account existence or delivery outcomes publicly.
  readMailConfig();resetBase();
  try{await requestReset(b.role,email);}catch(e){console.error('Password reset request:',e.code||'UNKNOWN',mailErrorMessage(e));}
  return NextResponse.json(generic);
 }catch(e){console.error('Reset request failed:',e.code||'UNKNOWN',mailErrorMessage(e));return NextResponse.json({error:'Password reset is temporarily unavailable. Please contact support.'},{status:503});}
}
