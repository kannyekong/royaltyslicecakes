import type { APIRoute } from 'astro';
import { getSessionClient } from '../../../lib/supabase';

export const POST: APIRoute = async (context) => {
  await getSessionClient(context).auth.signOut();
  return context.redirect('/admin/login', 303);
};
