import {NextResponse} from 'next/server';
import {getSession} from '@/lib/auth';
import {connectDB} from '@/lib/mongodb';
import Client from '@/models/Client';
import Vendor from '@/models/Vendor';
export async function POST(){
 const user=await getSession();
 if(!user||!['client','vendor'].includes(user.role)) return NextResponse.json({error:'Unauthorized'},{status:401});
 await connectDB();
 const Model=user.role==='client'?Client:Vendor;
 await Model.updateOne({_id:user.id,dashboardTourSeenAt:null},{$set:{dashboardTourSeenAt:new Date()}});
 return NextResponse.json({success:true});
}
