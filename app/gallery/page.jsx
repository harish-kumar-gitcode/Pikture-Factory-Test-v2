'use client';
import {useState} from 'react';
import {ArrowUpRight, Aperture, Heart, Users, Briefcase, Car, Sparkles, Film, LayoutGrid} from 'lucide-react';
import Navbar from '@/components/home/Navbar';
import Footer from '@/components/home/Footer';
import GalleryGrid from '@/components/gallery/GalleryGrid';
import {galleryCollections} from '@/lib/galleryCollections';
const icons={wedding:Heart,family:Users,corporate:Briefcase,automotive:Car,creative:Sparkles,films:Film,other:LayoutGrid};
export default function GalleryPage(){
 const [collection,setCollection]=useState('');
 const active=galleryCollections.find(c=>c.id===collection);
 return <><Navbar/><main className="pt-[120px] md:pt-[140px] pb-24"><div className="max-w-[1240px] mx-auto px-6 md:px-8">
 <header className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-9"><div><div className="inline-flex items-center gap-2.5 text-xs tracking-[.16em] uppercase text-gold font-semibold mb-4"><span className="w-6 h-px bg-gold"/>Our work</div><h1 className="font-head text-4xl md:text-5xl mb-3">Stories worth remembering.</h1><p className="text-secondary max-w-xl">Discover our work by collection, from intimate celebrations to ambitious brand productions.</p></div><span className="text-xs uppercase tracking-[.15em] text-secondary flex items-center gap-2"><Aperture size={16} className="text-gold"/> Photography & film</span></header>
 <nav aria-label="Gallery collections" className="rounded-2xl border border-border bg-white p-3 md:p-4 mb-7"><div className="pf-gallery-tabs"><button type="button" aria-pressed={!collection} onClick={()=>setCollection('')} className={`pf-gallery-tab rounded-xl font-medium transition ${!collection?'bg-primary text-white':'hover:bg-bglight text-secondary'}`}><Aperture size={16}/> <span>All work</span></button>{galleryCollections.map(c=>{const Icon=icons[c.id];return <button type="button" key={c.id} aria-pressed={collection===c.id} onClick={()=>setCollection(c.id)} className={`pf-gallery-tab rounded-xl font-medium transition ${collection===c.id?'bg-primary text-white':'hover:bg-bglight text-secondary'}`}><Icon size={16}/><span>{c.title}</span></button>})}</div><div className="border-t border-border mt-3 pt-3 px-2 flex gap-2 text-sm text-secondary items-start" aria-live="polite"><ArrowUpRight size={15} className="text-gold shrink-0 mt-0.5"/>{active?.description||'Explore all our approved work. Choose a collection to narrow your view.'}</div></nav>
 <GalleryGrid collection={collection} grouped/>
 </div></main><Footer/></>;
}
