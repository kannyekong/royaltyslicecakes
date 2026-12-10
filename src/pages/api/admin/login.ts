import type { APIRoute } from 'astro';
import { getSessionClient, getServiceClient } from '../../../lib/supabase';

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('password') ?? '');
  const supabase = getSessionClient(context);
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) return context.redirect('/admin/login?error=invalid', 303);

  const { data: profile } = await getServiceClient()
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle();
  if (profile?.role !== 'admin') {
    await supabase.auth.signOut();
    return context.redirect('/admin/login?error=unauthorised', 303);
  }

  return context.redirect('/admin/', 303);
};
