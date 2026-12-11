import type { APIRoute } from 'astro';
import { getServiceClient, requireAdmin } from '../../../lib/supabase';

/** Persist editable site details and upload homepage, about-section and store-location media. */
export const POST: APIRoute = async (context) => {
  if (!(await requireAdmin(context))) return new Response('Unauthorized', { status: 401 });
  const form = await context.request.formData();
  const supabase = getServiceClient();
  const fields = [
    'business_name', 'tagline', 'phone', 'whatsapp_number', 'email', 'address',
    'opening_hours', 'hero_title', 'hero_description', 'about_text',
    'instagram_url', 'facebook_url',
  ];
  const record: Record<string, unknown> = {};
  for (const field of fields) record[field] = String(form.get(field) ?? '').trim();

  const { data: currentSettings } = await supabase
    .from('site_settings')
    .select('hero_image_urls,hero_image_url,about_image_urls,about_image_url,visit_video_url')
    .eq('id', 1)
    .maybeSingle();

  const existingHeroImages: string[] = Array.isArray(currentSettings?.hero_image_urls)
    ? currentSettings.hero_image_urls
    : currentSettings?.hero_image_url ? [currentSettings.hero_image_url] : [];
  const removedHeroImages = form.getAll('remove_hero_images').map(String);
  const heroImageUrls = existingHeroImages.filter((url) => !removedHeroImages.includes(url));
  const heroFiles = form.getAll('hero_images').filter((file): file is File => file instanceof File && file.size > 0);
  if (heroFiles.length + heroImageUrls.length > 10) {
    return context.redirect('/admin/settings?error=hero_limit', 303);
  }
  for (const file of heroFiles) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      return context.redirect('/admin/settings?error=image', 303);
    }
    const extension = file.type.split('/')[1].replace('jpeg', 'jpg');
    const path = `hero_image/${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage.from('site-images').upload(path, file, { contentType: file.type, upsert: false });
    if (error) return context.redirect('/admin/settings?error=upload', 303);
    heroImageUrls.push(supabase.storage.from('site-images').getPublicUrl(path).data.publicUrl);
  }
  record.hero_image_urls = heroImageUrls;
  record.hero_image_url = heroImageUrls[0] ?? null;

  const existingAboutImages: string[] = Array.isArray(currentSettings?.about_image_urls)
    ? currentSettings.about_image_urls
    : currentSettings?.about_image_url ? [currentSettings.about_image_url] : [];
  const removedAboutImages = form.getAll('remove_about_images').map(String);
  const aboutImageUrls = existingAboutImages.filter((url) => !removedAboutImages.includes(url));
  const aboutFiles = form.getAll('about_images').filter((file): file is File => file instanceof File && file.size > 0);
  if (aboutFiles.length + aboutImageUrls.length > 10) {
    return context.redirect('/admin/settings?error=about_limit', 303);
  }
  for (const file of aboutFiles) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      return context.redirect('/admin/settings?error=image', 303);
    }
    const extension = file.type.split('/')[1].replace('jpeg', 'jpg');
    const path = `about_image/${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage.from('site-images').upload(path, file, { contentType: file.type, upsert: false });
    if (error) return context.redirect('/admin/settings?error=upload', 303);
    aboutImageUrls.push(supabase.storage.from('site-images').getPublicUrl(path).data.publicUrl);
  }
  record.about_image_urls = aboutImageUrls;
  record.about_image_url = aboutImageUrls[0] ?? null;

  let visitVideoUrl: string | null = currentSettings?.visit_video_url ?? null;
  if (form.get('remove_visit_video') === '1') visitVideoUrl = null;
  const videoFiles = form.getAll('visit_video').filter((file): file is File => file instanceof File && file.size > 0);
  if (videoFiles.length > 1) return context.redirect('/admin/settings?error=video', 303);
  if (videoFiles.length) {
    const file = videoFiles[0];
    if (!['video/mp4', 'video/webm'].includes(file.type) || file.size > 50 * 1024 * 1024) {
      return context.redirect('/admin/settings?error=video', 303);
    }
    const extension = file.type === 'video/webm' ? 'webm' : 'mp4';
    const path = `visit_video/${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage.from('site-images').upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    if (error) return context.redirect('/admin/settings?error=upload', 303);
    visitVideoUrl = supabase.storage.from('site-images').getPublicUrl(path).data.publicUrl;
  }
  record.visit_video_url = visitVideoUrl;

  const { error } = await supabase.from('site_settings').upsert({ id: 1, ...record });
  if (error) return context.redirect('/admin/settings?error=save', 303);
  return context.redirect('/admin/settings?saved=1', 303);
};
