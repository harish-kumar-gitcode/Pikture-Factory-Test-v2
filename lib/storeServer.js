import {DEFAULT_UPLOAD_LIMITS} from './uploadPolicy';
import {connectDB} from '@/lib/mongodb';
import Settings from '@/models/StoreSettings';
import GalleryItem from '@/models/GalleryItem';
import {catalog,extras} from '@/lib/catalog';
import {defaultCategories} from '@/lib/categories';
export async function getStore(){await connectDB();const rows=await Settings.find({key:{$in:['catalog','extras','categories','uploadLimits']}}).lean();const data=Object.fromEntries(rows.map(r=>[r.key,r.value]));const existing=await GalleryItem.distinct('category',{status:'approved',deletedByVendor:{$ne:true}});return {uploadLimits:{...DEFAULT_UPLOAD_LIMITS,...data.uploadLimits},catalog:catalog.map(p=>({...p,...data.catalog?.[p.slug]})),extras:data.extras||extras,categories:[...new Set([...(data.categories||defaultCategories),...existing.filter(Boolean)])],configuredCategories:data.categories||defaultCategories};}
