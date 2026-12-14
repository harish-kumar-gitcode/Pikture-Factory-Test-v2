export const MIN_PHOTO_BYTES=200*1024;
export const MAX_PHOTO_BYTES=5*1024*1024;
export const MAX_VIDEO_BYTES=200*1024*1024;
export const DEFAULT_UPLOAD_LIMITS={categories:24,photosPerCategory:20};
export const PHOTO_GUIDANCE='Compress your own photographs to JPEG (.jpg or .jpeg) before uploading. Each photo must be 200 KB–5 MB (maximum 5 MB). Videos: up to 200 MB.';
export const COPYRIGHT_NOTICE='I confirm that all work I upload is my own original work and that I hold the necessary rights to publish it. Copying images from the internet or uploading another person’s work without permission may result in copyright infringement. I am solely responsible for my uploads and any resulting claims; Pikture Factory does not assume responsibility for my infringement, to the extent permitted by law. Violations may result in permanent removal from the platform without prior notice.';
export const restrictedFolders=['pikture-factory/vendor-applications','pikture-factory/portfolio-uploads','pikture-factory/gallery-submissions'];
export function mediaError(type,bytes,format){
 if(!Number.isSafeInteger(bytes)||bytes<=0)return 'Invalid file size.';
 if(type==='image'){if(!['jpg','jpeg','image/jpeg'].includes(String(format).toLowerCase()))return 'Only JPEG (.jpg or .jpeg) photos are accepted. Compress and convert before uploading.';if(bytes<MIN_PHOTO_BYTES||bytes>MAX_PHOTO_BYTES)return 'Each JPEG photo must be between 200 KB and 5 MB.';return '';}
 if(type==='video')return bytes>MAX_VIDEO_BYTES?'Videos are limited to 200 MB.':'';
 return 'Choose a JPEG photo or video.';
}
export function fileError(file){return mediaError(file.type.startsWith('video/')?'video':file.type.startsWith('image/')?'image':'other',file.size,file.type);}
export function quotaError(items,category,type,limits){const used=new Set(items.map(i=>i.category));if(!used.has(category)&&used.size>=limits.categories)return `Category limit reached (${limits.categories} active categories). Remove work from a category before adding another.`;if(type==='image'&&items.filter(i=>i.category===category&&i.type==='image').length>=limits.photosPerCategory)return `Photo limit reached: ${limits.photosPerCategory} photos per category.`;return '';}
