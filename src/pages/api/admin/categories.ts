import type { APIRoute } from 'astro';
import { getServiceClient, requireAdmin } from '../../../lib/supabase';

export const POST: APIRoute = async (context) => {
  if (!(await requireAdmin(context))) return new Response('Unauthorized', { status: 401 });
  const form = await context.request.formData();
  const name = String(form.get('name') ?? '').trim();
  const slug = String(form.get('slug') ?? '')
    .trim()
    .toLowerCase();
  if (!name || !/^[a-z0-9-]+$/.test(slug))
    return context.redirect('/admin/products?error=category', 303);

  const supabase = getServiceClient();
  const [{ data: matchingName, error: nameError }, { data: matchingSlug, error: slugError }] =
    await Promise.all([
      supabase.from('categories').select('id').ilike('name', name).limit(1).maybeSingle(),
      supabase.from('categories').select('id').eq('slug', slug).limit(1).maybeSingle(),
    ]);

  if (nameError || slugError) return context.redirect('/admin/products?error=category', 303);
  if (matchingName || matchingSlug)
    return context.redirect('/admin/products?error=category_exists', 303);

  const { error } = await supabase.from('categories').insert({ name, slug });
  if (error) {
    if (error.code === '23505')
      return context.redirect('/admin/products?error=category_exists', 303);
    return context.redirect('/admin/products?error=category', 303);
  }
  return context.redirect('/admin/products?saved=1', 303);
};
