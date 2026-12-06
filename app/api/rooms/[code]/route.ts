import { env } from 'cloudflare:workers';
import { handle } from '../../../../game/api.mjs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, context: {params: Promise<{code:string}>}) { return handle(request,env,(await context.params).code); }
export const POST=GET;
