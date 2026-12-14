import type { APIRoute } from 'astro';
import { getServiceClient } from '../../lib/supabase';

const defaults = {
  primary: '#4B1479', accent: '#E3B93C', button: '#7E22CE', button_text: '#FFFFFF',
  secondary_button: '#4B1479', page_background: '#FFFFFF', surface: '#FFFFFF', text: '#25263A',
};

// Validate stored theme values before returning them as CSS custom properties.
export const GET: APIRoute = async () => {
  let theme: Record<string, unknown> = defaults;
  try {
    const { data } = await getServiceClient().from('site_settings').select('theme_config').eq('id', 1).maybeSingle();
    if (data?.theme_config && typeof data.theme_config === 'object') theme = { ...defaults, ...data.theme_config };
  } catch { /* Keep the original brand palette if settings cannot be loaded. */ }

  const safe = (key: keyof typeof defaults) => typeof theme[key] === 'string' && /^#[0-9A-Fa-f]{6}$/.test(theme[key] as string) ? theme[key] : defaults[key];
  const css = `:root{--brand-primary:${safe('primary')};--brand-accent:${safe('accent')};--brand-button:${safe('button')};--brand-button-text:${safe('button_text')};--brand-secondary-button:${safe('secondary_button')};--brand-page-background:${safe('page_background')};--brand-surface:${safe('surface')};--brand-text:${safe('text')}}`;
  const aliases = `:root{--ink:${safe('text')};--paper:${safe('page_background')};--soft:${safe('surface')};--accent:${safe('accent')};--brand-primary:${safe('primary')};--brand-accent:${safe('accent')};--brand-button:${safe('button')};--brand-button-text:${safe('button_text')};--brand-secondary-button:${safe('secondary_button')};--brand-page-background:${safe('page_background')};--brand-surface:${safe('surface')};--brand-text:${safe('text')}}`;
  return new Response(aliases, { headers: { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'no-store' } });
};
