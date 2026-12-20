import { env } from 'cloudflare:workers';
import { handleAdmin } from '../../game/admin.mjs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) { return handleAdmin(request, env); }
export const POST=GET;
