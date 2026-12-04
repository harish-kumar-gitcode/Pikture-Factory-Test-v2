import {NextResponse} from 'next/server';
import {getStore} from '@/lib/storeServer';
import {getSession} from '@/lib/auth';
import Settings from '@/models/StoreSettings';
import {catalog} from '@/lib/catalog';
import GalleryItem from '@/models/GalleryItem';
export const dynamic='force-dynamic';
export async function GET(){try{return NextResponse.json(await getStore())}catch{return NextResponse.json({error:'Catalogue unavailable'},{status:503})}}
const str=(v,n=300)=>String(v??'').trim().slice(0,n);
const price=v=>v===null||v===''?null:Number(v);
const validPrice=v=>v===null||Number.isFinite(v)&&v>=0;
const url=v=>{const s=str(v,2000);if(!s)return '';if(!/^https:\/\//i.test(s)&&!/^\/(?!\/)/.test(s))throw Error('Use HTTPS image URLs');return s};
export async function PATCH(req){if((await getSession())?.role!=='admin')return NextResponse.json({error:'Unauthorized'},{status:403});try{await getStore();const b=await req.json();let value; if(b.key==='catalog'){if(!catalog.some(p=>p.slug===b.slug))throw Error('Unknown package');const p=b.value;const cost=price(p.price);if(!validPrice(cost))throw Error('Invalid price');value={name:str(p.name),description:str(p.description,4000),duration:str(p.duration),crew:str(p.crew),price:cost,tax:!!p.tax,image:url(p.image),gallery:(p.gallery||[]).map(url).filter(Boolean).slice(0,12),features:(p.features||[]).map(x=>str(x,1000)).filter(Boolean)};if(!value.name)throw Error('Name required');await Settings.updateOne({key:'catalog'},{$set:{['value.'+b.slug]:value}},{upsert:true});}else if(b.key==='extras'){value=b.value.map(a=>({id:str(a.id),name:str(a.name),scope:['all','wedding-events','corporate-events'].includes(a.scope)?a.scope:'all',price:price(a.price),was:price(a.was),image:url(a.image)}));if(value.some(a=>!a.id||!a.name||!validPrice(a.price)||!validPrice(a.was))||new Set(value.map(a=>a.id)).size!==value.length)throw Error('Invalid add-ons');await Settings.updateOne({key:b.key},{$set:{value}},{upsert:true});}else if(b.key==='categories'){value=[...new Set(b.value.map(x=>str(x,100)).filter(Boolean))];if(!value.length)throw Error('At least one category required');if(b.renameFrom&&b.renameTo&&value.includes(b.renameTo))await GalleryItem.updateMany({category:b.renameFrom},{$set:{category:b.renameTo}});await Settings.updateOne({key:b.key},{$set:{value}},{upsert:true});}else throw Error('Unknown setting');return NextResponse.json(await getStore())}catch(e){return NextResponse.json({error:e.message},{status:400})}}
