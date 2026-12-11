import type { APIRoute } from 'astro';
import { getServiceClient, requireAdmin } from '../../../lib/supabase';

/** Create a category or update an existing category from the dedicated admin page. */
export const POST: APIRoute = async (context) => {
  if (!(await requireAdmin(context))) return new Response('Unauthorized', { status: 401 });
  const form = await context.request.formData();
  const id = String(form.get('id') ?? '').trim();
  const name = String(form.get('name') ?? '').trim();
  const slug = String(form.get('slug') ?? '').trim().toLowerCase();
  if (!name || name.length > 80 || !/^[a-z0-9-]{1,100}$/.test(slug)) return context.redirect('/admin/categories?error=invalid', 303);
  const supabase = getServiceClient();
  let nameQuery = supabase.from('categories').select('id').ilike('name', name).limit(1);
  let slugQuery = supabase.from('categories').select('id').eq('slug', slug).limit(1);
  if (id) { nameQuery = nameQuery.neq('id', id); slugQuery = slugQuery.neq('id', id); }
  const [{ data: matchingName, error: nameError }, { data: matchingSlug, error: slugError }] = await Promise.all([nameQuery.maybeSingle(), slugQuery.maybeSingle()]);
  if (nameError || slugError) return context.redirect('/admin/categories?error=save', 303);
  if (matchingName || matchingSlug) return context.redirect('/admin/categories?error=exists', 303);
  const result = id ? await supabase.from('categories').update({ name, slug }).eq('id', id) : await supabase.from('categories').insert({ name, slug });
  if (result.error) return context.redirect(result.error.code === '23505' ? '/admin/categories?error=exists' : '/admin/categories?error=save', 303);
  return context.redirect('/admin/categories?saved=1', 303);
};
