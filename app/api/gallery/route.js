import {randomUUID} from 'crypto';
import {quotaError} from '@/lib/uploadPolicy';
import {verifyVendorMedia} from '@/lib/verifyVendorMedia';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import GalleryItem from '@/models/GalleryItem';
import Vendor from '@/models/Vendor';
import { getSession } from '@/lib/auth';
import {getStore} from '@/lib/storeServer';
import Project from '@/models/Project';
import {galleryCollections,galleryCollectionFor} from '@/lib/galleryCollections';
export const runtime='nodejs';
export const maxDuration=60;

// GET /api/gallery?category=&featured=&gallery=  — PUBLIC: only approved (and not vendor-deleted) items,
// for the homepage + gallery page. Pass featured=1 for the curated homepage showcase, or
// gallery=1 for the curated public /gallery page selection.
//
// GET /api/gallery?admin=1&status=&vendor=&search=  — ADMIN: "View Vendor Gallery" screen.
// Returns every status (including vendor-deleted, marked so the admin can still see it) for
// browsing/searching a vendor's uploads and toggling which ones are featured on the homepage
// or curated for the full gallery page.
export async function GET(req) {
  await connectDB();
  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category') || '';
  const isAdminRequest = searchParams.get('admin') === '1';

  if (isAdminRequest) {
    const session = await getSession();
    if (!session || session.role !== 'admin') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const status = searchParams.get('status') || '';
    const vendorId = searchParams.get('vendor') || '';
    const projectId = searchParams.get('project') || '';
    const search = searchParams.get('search') || '';

    const query = {};
    if (status) query.status = status;
    if (vendorId) query.vendor = vendorId;
    if (projectId === 'none') query.project = null;
    else if (projectId) query.project = projectId;
    if (category) query.category = category;
    if (search) {
      const matchingVendors = await Vendor.find({
        $or: [
          { firstName: { $regex: search, $options: 'i' } },
          { lastName: { $regex: search, $options: 'i' } },
          { businessName: { $regex: search, $options: 'i' } },
          { vendorCode: { $regex: search, $options: 'i' } },
          { phone: { $regex: search, $options: 'i' } },
        ],
      }).select('_id');
      query.$or = [
        { vendorCode: { $regex: search, $options: 'i' } },
        { vendor: { $in: matchingVendors.map((v) => v._id) } },
      ];
    }

    const items = await GalleryItem.find(query)
      .populate('vendor', 'firstName lastName vendorCode businessName')
      .populate('project', 'projectCode')
      .sort({ createdAt: -1 })
      .limit(400);
    return NextResponse.json({ items });
  }

  const featured = searchParams.get('featured') === '1';
  const curatedGallery = searchParams.get('gallery') === '1';
  const query = { status: 'approved', deletedByVendor: { $ne: true } };
  if (category) query.category = category;
  const collection = searchParams.get('collection');
  if (collection && galleryCollections.some(c=>c.id===collection)) {
    const categories = await GalleryItem.distinct('category', query);
    query.category = {$in:categories.filter(c=>galleryCollectionFor(c)===collection)};
  }
  if (featured) query.featuredHome = true;
  if (curatedGallery) query.featuredGallery = true;

  const items = await GalleryItem.find(query).sort({ createdAt: -1 }).limit(200);
  return NextResponse.json({ items });
}

// POST /api/gallery — vendor submits a photo/video (already uploaded to Cloudinary) for admin approval
export async function POST(req) {
  const session = await getSession();
  if (!session || session.role !== 'vendor') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    await connectDB();
    const {configuredCategories,uploadLimits}=await getStore();
    if(!configuredCategories.includes(body.category))return NextResponse.json({error:'Choose a valid category'},{status:400});
    if(body.projectId&&!await Project.exists({_id:body.projectId,vendor:session.id}))return NextResponse.json({error:'Project not assigned to you'},{status:403});
    let media;try{media=await verifyVendorMedia(body,body.projectId?'pikture-factory/gallery-submissions':'pikture-factory/portfolio-uploads');}catch(e){console.error('Gallery media verification:',e.http_code||e.code||'INVALID_MEDIA',e.message);return NextResponse.json({error:'Media verification failed. Use a compressed JPEG (200 KB–5 MB) or supported video. If the file is valid, contact support.'},{status:400});}
    const lock=randomUUID();const acquired=await Vendor.findOneAndUpdate({_id:session.id,$or:[{galleryUploadLockUntil:null},{galleryUploadLockUntil:{$lt:new Date()}}]},{$set:{galleryUploadLock:lock,galleryUploadLockUntil:new Date(Date.now()+60000)}});
    if(!acquired)return NextResponse.json({error:'Another upload is being saved. Please retry.'},{status:409});
    try{
      const active=await GalleryItem.find({vendor:session.id,deletedByVendor:{$ne:true}}).select('category type publicId').lean();
      if(active.some(i=>i.publicId===media.publicId))return NextResponse.json({error:'This file has already been submitted.'},{status:409});
      const limit=quotaError(active,body.category,media.type,uploadLimits);if(limit)return NextResponse.json({error:limit},{status:400});
      const item=await GalleryItem.create({...media,category:body.category,vendor:session.id,vendorCode:session.vendorCode,project:body.projectId||null});
      return NextResponse.json({success:true,item},{status:201});
    }finally{await Vendor.updateOne({_id:session.id,galleryUploadLock:lock},{$unset:{galleryUploadLock:1,galleryUploadLockUntil:1}});}

  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to submit upload.' }, { status: 500 });
  }
}
