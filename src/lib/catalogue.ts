import { getServiceClient } from './supabase';

/** Return only catalogue items that the public website is allowed to display. */
export async function getActiveProducts() {
  if (!import.meta.env.PUBLIC_SUPABASE_URL || !import.meta.env.SUPABASE_SERVICE_ROLE_KEY) return [];
  const { data } = await getServiceClient()
    .from('products')
    .select(
      'id, category_id, name, slug, short_description, description, price_kobo, price_label, image_url, image_alt, is_featured, is_available, category:categories(name)',
    )
    .eq('is_active', true)
    .eq('is_available', true)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });
  return data ?? [];
}
