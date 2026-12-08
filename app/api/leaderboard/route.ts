import { env } from 'cloudflare:workers';
import { handleLeaderboard } from '../../../game/profiles.mjs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) { return handleLeaderboard(request, env); }
