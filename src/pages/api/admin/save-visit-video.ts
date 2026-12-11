import type { APIRoute } from 'astro';
import { getServiceClient, requireAdmin } from '../../../lib/supabase';

/** Save and read back the uploaded public video URL so the admin can confirm persistence. */
export const POST: APIRoute = async (context) => {
  if (!(await requireAdmin(context))) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await context.request.json().catch(() => null);
  const videoUrl = typeof body?.videoUrl === 'string' ? body.videoUrl.trim() : '';
  const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL;
  const expectedPrefix = `${supabaseUrl}/storage/v1/object/public/site-images/visit_video/`;

  if (!videoUrl || !videoUrl.startsWith(expectedPrefix)) {
    return Response.json({ error: 'The uploaded video URL is not valid for the store video folder.' }, { status: 400 });
  }

  const supabase = getServiceClient();
  const { data, error } = await supabase
    .from('site_settings')
    .update({ visit_video_url: videoUrl })
    .eq('id', 1)
    .select('visit_video_url')
    .maybeSingle();

  if (error) {
    return Response.json({ error: `Supabase could not save the video URL: ${error.message}` }, { status: 500 });
  }
  if (!data) {
    return Response.json({ error: 'No site_settings row with id 1 was found. The video URL was not saved.' }, { status: 404 });
  }
  if (data.visit_video_url !== videoUrl) {
    return Response.json({ error: 'Supabase did not return the saved video URL.' }, { status: 500 });
  }

  return Response.json({ visit_video_url: data.visit_video_url }, {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  });
};
