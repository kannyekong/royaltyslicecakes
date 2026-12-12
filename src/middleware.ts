import { defineMiddleware } from 'astro:middleware';
import { createServerClient } from '@supabase/ssr';

/** Read cookies from the incoming HTTP request for Supabase session management. */
function getRequestCookies(request: Request) {
  const cookieHeader = request.headers.get('cookie') ?? '';

  return cookieHeader
    .split(';')
    .map((cookie) => cookie.trim())
    .filter(Boolean)
    .map((cookie) => {
      const separatorIndex = cookie.indexOf('=');

      if (separatorIndex === -1) {
        return null;
      }

      const name = cookie.slice(0, separatorIndex).trim();
      const rawValue = cookie.slice(separatorIndex + 1).trim();

      let value = rawValue;

      try {
        value = decodeURIComponent(rawValue);
      } catch {
        // Keep the original value if it is not valid URI encoding.
      }

      return { name, value };
    })
    .filter((cookie): cookie is { name: string; value: string } => cookie !== null);
}

/** Create one cookie-aware Supabase session client per request. */
export const onRequest = defineMiddleware(async (context, next) => {
  const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL;
  const supabasePublishableKey = import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    return next();
  }

  const responseHeaders = new Headers();

  context.locals.supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return getRequestCookies(context.request);
      },

      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value, options }) => {
          context.cookies.set(name, value, options);
        });

        Object.entries(headers ?? {}).forEach(([name, value]) => {
          responseHeaders.set(name, value);
        });
      },
    },
  });

  const response = await next();

  responseHeaders.forEach((value, name) => {
    response.headers.set(name, value);
  });

  return response;
});
