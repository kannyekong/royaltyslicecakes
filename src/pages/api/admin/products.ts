import type { APIRoute } from 'astro';
import { getServiceClient, requireAdmin } from '../../../lib/supabase';

/** Create or update a catalogue item, uploading a replacement image when supplied. */
export const POST: APIRoute = async (context) => {
  if (!(await requireAdmin(context))) return new Response('Unauthorized', { status: 401 });

  const form = await context.request.formData();
  const id = String(form.get('id') ?? '').trim();
  const name = String(form.get('name') ?? '').trim();
  const slug = String(form.get('slug') ?? '')
    .trim()
    .toLowerCase();
  const price = String(form.get('priceNaira') ?? '').trim();
  const priceLabel = String(form.get('priceLabel') ?? '').trim();
  const categoryId = String(form.get('categoryId') ?? '').trim();
  const shortDescription = String(form.get('shortDescription') ?? '').trim();
  const description = String(form.get('description') ?? '').trim();
  const imageAlt = String(form.get('imageAlt') ?? '').trim();
  const isFeatured = form.get('isFeatured') === 'on';
  const isAvailable = form.get('isAvailable') === 'on';
  const isActive = form.get('isActive') === 'on';

  if (!name || !slug || (price && (!Number.isFinite(Number(price)) || Number(price) < 0))) {
    return context.redirect('/admin/products?error=invalid', 303);
  }

  const supabase = getServiceClient();
  let imageUrl = String(form.get('existingImageUrl') ?? '').trim() || null;
  const image = form.get('image');
  if (image instanceof File && image.size > 0) {
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(image.type) ||
      image.size > 5 * 1024 * 1024
    ) {
      return context.redirect('/admin/products?error=image', 303);
    }
    const extension = image.type.split('/')[1].replace('jpeg', 'jpg');
    const path = `${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from('product-images')
      .upload(path, image, { contentType: image.type, upsert: false });
    if (uploadError) return context.redirect('/admin/products?error=upload', 303);
    imageUrl = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
  }

  const record = {
    name,
    slug,
    price_kobo: price ? Math.round(Number(price) * 100) : null,
    price_label: priceLabel || null,
    category_id: categoryId || null,
    short_description: shortDescription || null,
    description: description || null,
    image_url: imageUrl,
    image_alt: imageAlt || name,
    is_featured: isFeatured,
    is_available: isAvailable,
    is_active: isActive,
  };

  const result = id
    ? await supabase.from('products').update(record).eq('id', id)
    : await supabase.from('products').insert(record);

  if (result.error) return context.redirect('/admin/products?error=save', 303);
  return context.redirect('/admin/products?saved=1', 303);
};

export const DELETE: APIRoute = async (context) => {
  if (!(await requireAdmin(context))) return new Response('Unauthorized', { status: 401 });
  const body = await context.request.json();
  const id = String(body.id ?? '');
  if (!id) return Response.json({ error: 'Product ID is required.' }, { status: 400 });
  const { error } = await getServiceClient()
    .from('products')
    .update({ is_active: false })
    .eq('id', id);
  if (error) return Response.json({ error: 'Could not archive product.' }, { status: 500 });
  return Response.json({ ok: true });
};
