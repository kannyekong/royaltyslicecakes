-- Store editable brand colours for the public website and admin dashboard.
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS theme_config jsonb NOT NULL DEFAULT '{
    "primary": "#4B1479",
    "accent": "#E3B93C",
    "button": "#7E22CE",
    "button_text": "#FFFFFF",
    "secondary_button": "#4B1479",
    "page_background": "#FFFFFF",
    "surface": "#FFFFFF",
    "text": "#25263A"
  }'::jsonb;
