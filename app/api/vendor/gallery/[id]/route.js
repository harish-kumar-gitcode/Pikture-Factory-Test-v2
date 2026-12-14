import {randomUUID} from 'crypto';
import Vendor from '@/models/Vendor';
import {getStore} from '@/lib/storeServer';
import {quotaError} from '@/lib/uploadPolicy';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import GalleryItem from '@/models/GalleryItem';
import { getSession } from '@/lib/auth';

// PATCH — a vendor removes (or restores) one of their own uploads.
// This is a soft delete: it disappears from the vendor's active list and from the
// public site, but the admin can still see the item, marked "Deleted by vendor".
export async function PATCH(req, { params }) {
  const { id } = await params;
  const session = await getSession();
  if (!session || session.role !== 'vendor') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await connectDB();
  const item = await GalleryItem.findById(id);
  if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (item.vendor.toString() !== session.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });

  const body = await req.json();
  if (body.action === 'delete') {
    item.deletedByVendor = true;
    item.featuredHome = false;
  } else if (body.action === 'restore') {
    if(!item.deletedByVendor)return NextResponse.json({success:true,item});
    const {configuredCategories,uploadLimits}=await getStore();if(!configuredCategories.includes(item.category))return NextResponse.json({error:'This category is no longer available.'},{status:400});
    const lock=randomUUID();const acquired=await Vendor.findOneAndUpdate({_id:session.id,$or:[{galleryUploadLockUntil:null},{galleryUploadLockUntil:{$lt:new Date()}}]},{$set:{galleryUploadLock:lock,galleryUploadLockUntil:new Date(Date.now()+60000)}});if(!acquired)return NextResponse.json({error:'Another upload is being saved. Please retry.'},{status:409});
    try{const active=await GalleryItem.find({vendor:session.id,deletedByVendor:{$ne:true}}).select('category type').lean();const error=quotaError(active,item.category,item.type,uploadLimits);if(error)return NextResponse.json({error},{status:400});item.deletedByVendor=false;await item.save();return NextResponse.json({success:true,item});}finally{await Vendor.updateOne({_id:session.id,galleryUploadLock:lock},{$unset:{galleryUploadLock:1,galleryUploadLockUntil:1}});}
  }

  await item.save();
  return NextResponse.json({ success: true, item });
}
