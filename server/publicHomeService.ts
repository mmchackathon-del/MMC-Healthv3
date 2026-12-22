import { createClient } from '@supabase/supabase-js';
import { getSupabaseServerEnv } from './env.ts';
import { enforceHttpMethod, sendJson, type NodeHttpRequest, type NodeHttpResponse } from './httpUtils.ts';

export async function handlePublicHomeRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceHttpMethod(req, res, ['GET'])) return;

  const env = getSupabaseServerEnv();
  if (!env.hasPublicConfig) {
    sendJson(res, 200, { stats: null, announcements: [], faqs: [], schemaPending: false }, 'public, max-age=30');
    return;
  }

  try {
    const client = createClient(env.url, env.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const [statsRes, annRes, faqRes] = await Promise.all([
      client.rpc('get_public_platform_stats'),
      client
        .from('platform_announcements')
        .select('*')
        .eq('is_published', true)
        .order('published_at', { ascending: false })
        .limit(6),
      client
        .from('cms_faqs')
        .select('*')
        .eq('is_published', true)
        .order('sort_order', { ascending: true })
        .limit(40),
    ]);

    sendJson(
      res,
      200,
      {
        stats: statsRes.error ? null : (statsRes.data ?? null),
        announcements: annRes.error ? [] : (annRes.data ?? []),
        faqs: faqRes.error ? [] : (faqRes.data ?? []),
        schemaPending: Boolean(statsRes.error || annRes.error || faqRes.error),
      },
      'public, max-age=30'
    );
  } catch {
    sendJson(res, 200, { stats: null, announcements: [], faqs: [], schemaPending: true }, 'no-store');
  }
}
