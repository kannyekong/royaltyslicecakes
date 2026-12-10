import type { APIRoute } from 'astro';
import { getServiceClient, requireAdmin } from '../../../lib/supabase';

/** Persist editable site details and any newly uploaded homepage/about images. */
export const POST: APIRoute = async (context) => {
  if (!(await requireAdmin(context))) return new Response('Unauthorized', { status: 401 });
  const form = await context.request.formData();
  const supabase = getServiceClient();
  const fields = [
    'business_name',
    'tagline',
    'phone',
    'whatsapp_number',
    'email',
    'address',
    'opening_hours',
    'hero_title',
    'hero_description',
    'about_text',
    'instagram_url',
    'facebook_url',
  ];
  const record: Record<string, string | null> = {};
  for (const field of fields) record[field] = String(form.get(field) ?? '').trim();

  for (const field of ['hero_image', 'about_image']) {
    const file = form.get(field);
    if (file instanceof File && file.size > 0) {
      if (
        !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
        file.size > 5 * 1024 * 1024
      ) {
        return context.redirect('/admin/settings?error=image', 303);
      }
      const extension = file.type.split('/')[1].replace('jpeg', 'jpg');
      const path = `${field}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage
        .from('site-images')
        .upload(path, file, { contentType: file.type, upsert: false });
      if (error) return context.redirect('/admin/settings?error=upload', 303);
      const url = supabase.storage.from('site-images').getPublicUrl(path).data.publicUrl;
      record[field === 'hero_image' ? 'hero_image_url' : 'about_image_url'] = url;
    }
  }

  const { error } = await supabase.from('site_settings').upsert({ id: 1, ...record });
  if (error) return context.redirect('/admin/settings?error=save', 303);
  return context.redirect('/admin/settings?saved=1', 303);
};
