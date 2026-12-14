import type { APIRoute } from 'astro';
import { getServiceClient, requireAdmin } from '../../../lib/supabase';

const defaults = {
  primary: '#4B1479', accent: '#E3B93C', button: '#7E22CE', button_text: '#FFFFFF',
  secondary_button: '#4B1479', page_background: '#FFFFFF', surface: '#FFFFFF', text: '#25263A',
};

// Accept only complete six-digit hex colours so saved values cannot inject CSS.
const isHexColour = (value: unknown): value is string => typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value);

export const POST: APIRoute = async (context) => {
  if (!(await requireAdmin(context))) return new Response('Unauthorized', { status: 401 });
  let payload: Record<string, unknown>;
  try { payload = await context.request.json(); } catch { return new Response('Invalid JSON body', { status: 400 }); }

  const theme = { ...defaults };
  for (const key of Object.keys(defaults) as (keyof typeof defaults)[]) {
    const value = payload[key];
    if (!isHexColour(value)) return new Response(`Invalid colour for ${key}`, { status: 400 });
    theme[key] = value.toUpperCase();
  }

  const { error } = await getServiceClient().from('site_settings').upsert({ id: 1, theme_config: theme });
  if (error) return new Response('Could not save theme settings.', { status: 500 });
  return Response.json({ success: true, theme });
};
