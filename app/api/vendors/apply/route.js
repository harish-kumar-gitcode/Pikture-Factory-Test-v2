import {verifyVendorMedia} from '@/lib/verifyVendorMedia';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Vendor from '@/models/Vendor';
export const runtime='nodejs';
export const maxDuration=60;

// POST /api/vendors/apply — public vendor registration (final step of the wizard).
// Media is uploaded directly to Cloudinary in the browser; this receives the resulting URLs.
export async function POST(req) {
  try {
    const body = await req.json();
    const firstName = String(body.firstName || '').trim();
    const lastName = String(body.lastName || '').trim();
    const businessName = String(body.businessName || '').trim();
    const location = String(body.location || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    if (!firstName || !lastName || !businessName || !location || !email || !phone) return NextResponse.json({ error: 'Please complete all required fields.' }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    if (!/^[+\d][\d\s()-]{7,}$/.test(phone)) return NextResponse.json({ error: 'Please enter a valid phone number.' }, { status: 400 });
    if(body.agreedToTerms!==true||body.copyrightAccepted!==true)return NextResponse.json({error:'Accept the terms and copyright acknowledgement.'},{status:400});
    if(!Array.isArray(body.portfolioSamples)||body.portfolioSamples.length<1||body.portfolioSamples.length>3)return NextResponse.json({error:'Upload 1–3 samples.'},{status:400});
    let portfolioSamples;try{portfolioSamples=await Promise.all(body.portfolioSamples.map(item=>verifyVendorMedia(item,'pikture-factory/vendor-applications')));}catch(e){return NextResponse.json({error:'Media verification failed. Check JPEG format and 200 KB–5 MB size, then retry.'},{status:400});}
    await connectDB();

    const vendor = await Vendor.create({
      firstName,
      lastName,
      businessName,
      servicesProvided: body.servicesProvided || [],
      location,
      yearsOfExperience: body.yearsOfExperience || 0,
      email,
      phone,
      portfolioSamples,
      termsAcceptedAt:new Date(),copyrightAcceptedAt:new Date(),copyrightPolicyVersion:"2026-12-v1",
      status: 'pending',
    });

    return NextResponse.json({ success: true, vendor }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to submit application.' }, { status: 500 });
  }
}
