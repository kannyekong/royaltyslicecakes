alter table public.site_settings
  add column if not exists hero_image_urls jsonb not null default '[]'::jsonb;

update public.site_settings
set hero_image_urls = jsonb_build_array(hero_image_url)
where hero_image_url is not null
  and (hero_image_urls is null or hero_image_urls = '[]'::jsonb);
