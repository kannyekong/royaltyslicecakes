alter table public.site_settings
  add column if not exists about_image_urls jsonb not null default '[]'::jsonb;

update public.site_settings
set about_image_urls = jsonb_build_array(about_image_url)
where about_image_url is not null
  and (about_image_urls is null or about_image_urls = '[]'::jsonb);
