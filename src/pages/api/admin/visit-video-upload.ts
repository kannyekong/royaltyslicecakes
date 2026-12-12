import type { APIRoute } from 'astro';
import { getServiceClient, requireAdmin } from '../../../lib/supabase';

/** Issue a short-lived signed upload token for an authenticated administrator's store video. */
export const POST: APIRoute = async (context) => {
  if (!(await requireAdmin(context))) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const body = await context.request.json().catch(() => null);
  const contentType = body?.contentType;
  if (!['video/mp4', 'video/webm'].includes(contentType)) {
    return new Response(JSON.stringify({ error: 'Only MP4 and WebM videos are supported.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const extension = contentType === 'video/webm' ? 'webm' : 'mp4';
  const path = `visit_video/${crypto.randomUUID()}.${extension}`;
  const supabase = getServiceClient();
  const { data, error } = await supabase.storage
    .from('site-images')
    .createSignedUploadUrl(path, { upsert: false });

  if (error || !data) {
    return new Response(JSON.stringify({ error: 'Could not create a secure upload URL.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const publicUrl = supabase.storage.from('site-images').getPublicUrl(path).data.publicUrl;
  return new Response(JSON.stringify({ path, token: data.token, publicUrl }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
};
