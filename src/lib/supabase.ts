import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { APIContext } from 'astro';

const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL;
// const supabasePublishableKey = import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = import.meta.env.SUPABASE_SERVICE_ROLE_KEY;

/** Create a Supabase client that reads and refreshes the current Astro auth session cookies. */
export function getSessionClient(context: APIContext) {
  const client = context.locals.supabase;
  if (!client)
    throw new Error(
      'Supabase session middleware is not configured. Check the public Supabase environment variables.',
    );
  return client;
}

/** Create a server-only client for trusted database and Storage operations. */
export function getServiceClient(): SupabaseClient {
  if (!supabaseUrl || !serviceRoleKey)
    throw new Error('Supabase server environment variables are missing.');
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/** Verify the signed-in user has an explicitly provisioned admin profile. */
export async function requireAdmin(context: APIContext) {
  const sessionClient = getSessionClient(context);
  const {
    data: { user },
    error,
  } = await sessionClient.auth.getUser();
  if (error || !user) return null;

  const { data: profile, error: profileError } = await getServiceClient()
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || profile?.role !== 'admin') return null;
  return user;
}

/** Read editable public business details, falling back to safe setup copy before Supabase is configured. */
export async function getSiteSettings() {
  const fallback = {
    business_name: 'Your Bakery Name',
    tagline: 'Beautifully made. Lovingly shared.',
    phone: '',
    whatsapp_number: '',
    email: '',
    address: '',
    opening_hours: '',
    hero_title: 'A little something wonderful.',
    hero_description: 'Freshly made cakes, pastries and treats for every occasion.',
    hero_image_url: null,
    hero_image_urls: [],
    about_text: '',
    about_image_url: null,
    instagram_url: '',
    facebook_url: '',
    invoice_vat_rate: 7.5,
  };
  if (!supabaseUrl || !serviceRoleKey) return fallback;
  const { data } = await getServiceClient()
    .from('site_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();
  return data ?? fallback;
}

/** Format a stored kobo amount as NGN, while allowing a manually entered display label. */
export function formatNaira(priceKobo: number | null, priceLabel?: string | null) {
  if (priceLabel) return priceLabel;
  if (priceKobo === null || priceKobo === undefined) return 'Contact us for price';
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 2,
  }).format(priceKobo / 100);
}
