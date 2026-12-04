import { NextResponse } from 'next/server';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/mongodb';
import Client from '@/models/Client';
import { getSession } from '@/lib/auth';
import {requestReset} from '@/lib/resetPassword';

function makePassword() {
  return `PF-${crypto.randomBytes(4).toString('hex').toUpperCase()}!`;
}

export async function POST(req, { params }) {
  const session = await getSession();
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 401 });
  }

  const { id } = await params;
  await connectDB();
  const client = await Client.findById(id);
  if (!client) return NextResponse.json({ error: 'Client not found.' }, { status: 404 });
  if (!client.email) return NextResponse.json({ error: 'This client has no email address.' }, { status: 400 });

  try {await requestReset('client',client.email);return NextResponse.json({success:true,message:'Password reset link requested.'});}catch(e){return NextResponse.json({error:e.message},{status:502});}
}
