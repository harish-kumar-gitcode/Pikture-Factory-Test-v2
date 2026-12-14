import cloudinary from '@/lib/cloudinary';
import {mediaError} from '@/lib/uploadPolicy';
// Verify actual Cloudinary metadata, never trust the browser's size, format, or URL.
export async function verifyVendorMedia(input,folder){
 const type=input.type;const id=String(input.publicId||'');
 if(!['image','video'].includes(type)||!id||id.length>512||id.includes('..'))throw Error('Invalid uploaded media reference.');
 const asset=await cloudinary.api.resource(id,{resource_type:type,type:'upload'});
 const inFolder=id.startsWith(folder+'/')||asset.asset_folder===folder||asset.folder===folder;
 if(!inFolder)throw Error('Uploaded asset is in the wrong folder.');
 const error=mediaError(type,asset.bytes,asset.format);if(error)throw Error(error);
 if(!asset.secure_url||asset.public_id!==id)throw Error('Uploaded media could not be verified.');
 return {url:asset.secure_url,publicId:id,type};
}
