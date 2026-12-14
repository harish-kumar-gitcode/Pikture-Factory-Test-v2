import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Vendor from '@/models/Vendor';
import { getSession } from '@/lib/auth';
import {requestReset} from '@/lib/resetPassword';
import {mailErrorMessage} from '@/lib/mailConfig';
export const runtime='nodejs';
export const maxDuration=60;

export async function POST(req, { params }) {
  const session = await getSession();
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 401 });
  }

  const { id } = await params;
  await connectDB();
  const vendor = await Vendor.findById(id);
  if (!vendor) return NextResponse.json({ error: 'Vendor not found.' }, { status: 404 });
  if (!vendor.email) return NextResponse.json({ error: 'This vendor has no email address.' }, { status: 400 });
  if (vendor.status !== 'approved') return NextResponse.json({ error: 'Only an approved vendor can receive a portal password.' }, { status: 409 });

  try {const result=await requestReset('vendor',vendor.email,vendor._id);if(result==='cooldown')return NextResponse.json({error:'A reset was requested recently. Wait one minute before retrying.'},{status:429});if(result!=='sent')return NextResponse.json({error:'No eligible account found.'},{status:404});return NextResponse.json({success:true,message:'Reset email accepted by the SMTP server. Check the inbox or spam folder.'});}catch(e){console.error("Admin reset:",e.code||"UNKNOWN",mailErrorMessage(e));return NextResponse.json({error:mailErrorMessage(e)},{status:502});}
}
