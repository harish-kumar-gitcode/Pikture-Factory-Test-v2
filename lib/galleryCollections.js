// Public presentation only. Vendor/admin upload categories remain unchanged.
export const galleryCollections = [
  {id:'wedding', title:'Wedding', description:'Wedding stories, pre-wedding, engagements and candid moments.'},
  {id:'family', title:'Family & Events', description:'Birthdays, newborns, maternity and family celebrations.'},
  {id:'corporate', title:'Corporate & Brands', description:'Conferences, products, brand campaigns and advertising.'},
  {id:'automotive', title:'Automotive', description:'Cars, bikes and automotive stories.'},
  {id:'creative', title:'Creative & Lifestyle', description:'Fashion, portraits, creators, reels and countdowns.'},
  {id:'films', title:'Films & Aerial', description:'Aerial imagery, short films, music videos and editing.'},
  {id:'other', title:'More Work', description:'Other creative projects and new collections.'},
];
export function galleryCollectionFor(value){
  const s=String(value||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  if(/\b(car|cars|bike|bikes|automobile|automobiles|automotive|motography|vehicle|vehicles)\b/.test(s)) return 'automotive';
  if(/\b(countdown|reels?|influencers?|creators?|fashion|model|models|portrait|portraits|lifestyle)\b/.test(s)) return 'creative';
  if(/\b(weddings?|engagements?|candid|bridal)\b/.test(s)) return 'wedding';
  if(/\b(birthdays?|newborn|maternity|family|parties|party|baby|naming|cradle|anniversar\w*|housewarming|events?|kids|celebrations?)\b/.test(s)&&! /\b(corporate|business|conference|conferences)\b/.test(s)) return 'family';
  if(/\b(corporate|conferences?|offices?|business(?:es)?|brand|brands|campaigns?|ads?|advertisements?|catalogue|catalog|products?|commercial|e commerce|headshots?|testimonials?)\b/.test(s)) return 'corporate';
  if(/\b(aerial|drone|films?|music|editing|cinematography)\b/.test(s)) return 'films';
  return 'other';
}
