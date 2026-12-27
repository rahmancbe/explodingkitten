import { env } from 'cloudflare:workers';
import { handleProfile, getProfile } from '../../../game/profiles.mjs';
import ranjith from '../../../game/portraits/Ranjith.gif?inline';
import vamsi from '../../../game/portraits/Vamsi.gif?inline';
import charles from '../../../game/portraits/Charles.gif?inline';
import rahman from '../../../game/portraits/Rahman.gif?inline';

import Ranjith from '../../../game/portraits/Ranjith.webp?inline';
import Vamsi from '../../../game/portraits/Vamsi.webp?inline';
import Charles from '../../../game/portraits/Charles.webp?inline';
import Rahman from '../../../game/portraits/Rahman.webp?inline';
const strips=[Ranjith,Vamsi,Charles,Rahman];
const comics = [ranjith, vamsi, charles, rahman];
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
 const comic = new URL(request.url).searchParams.get('comic');
 if (request.method !== 'GET' || comic === null) return handleProfile(request, env);
 if (!/^2[0-3]$/.test(comic)) return new Response(null, {status:404});
 if (!await getProfile(request, env.DB)) return new Response(null, {status:401});
 const strip=new URL(request.url).searchParams.get("view")==="seat";
 const bytes = atob((strip?strips:comics)[Number(comic)-20].split(',')[1]);
 return new Response(Uint8Array.from(bytes, x=>x.charCodeAt(0)), {headers:{
  'content-type':strip?'image/webp':'image/gif','cache-control':'private, max-age=300',
  'x-content-type-options':'nosniff','cross-origin-resource-policy':'same-origin'
 }});
}
export const POST=GET;
