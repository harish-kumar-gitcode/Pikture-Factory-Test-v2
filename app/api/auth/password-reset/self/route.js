import {NextResponse} from 'next/server';
import {getSession} from '@/lib/auth';
import {connectDB} from '@/lib/mongodb';
import {requestReset} from '@/lib/resetPassword';
import {mailErrorMessage} from '@/lib/mailConfig';
import Admin from '@/models/Admin';
import Client from '@/models/Client';
import Vendor from '@/models/Vendor';
export const runtime='nodejs';
export const maxDuration=60;
const models={admin:Admin,client:Client,vendor:Vendor};
export async function POST(){
 try{const session=await getSession();if(!session||!models[session.role])return NextResponse.json({error:'Sign in again to request account recovery.'},{status:401});await connectDB();const account=await models[session.role].findById(session.id).select('email');if(!account?.email)return NextResponse.json({error:'Registered email is missing. Contact support.'},{status:400});const result=await requestReset(session.role,account.email,account._id);if(result==='cooldown')return NextResponse.json({error:'A reset link was requested recently. Wait one minute and check your inbox.'},{status:429});if(result!=='sent')return NextResponse.json({error:'No eligible account found.'},{status:404});return NextResponse.json({success:true,message:'Reset link accepted by the SMTP server. Check your inbox and spam.'});}catch(e){console.error('Authenticated reset failed:',e.code||'UNKNOWN',mailErrorMessage(e));return NextResponse.json({error:mailErrorMessage(e)},{status:503});}
}
