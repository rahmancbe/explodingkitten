import { env } from 'cloudflare:workers';
import { handle } from '../../../game/api.mjs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request) { return handle(request, env); }
