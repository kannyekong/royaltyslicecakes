alter table public.site_settings
  add column if not exists visit_video_url text;
