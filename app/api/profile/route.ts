import { env } from 'cloudflare:workers';
import { handleProfile } from '../../../game/profiles.mjs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) { return handleProfile(request, env); }
export const POST=GET;
