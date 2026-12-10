import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const clientDir = path.join(dist, 'client');
const outputDir = await (async () => {
  try {
    await readFile(path.join(clientDir, 'favicon.svg'));
    return clientDir;
  } catch {
    return dist;
  }
})();

const siteUrl = process.env.PUBLIC_SITE_URL;
if (siteUrl && process.env.PUBLIC_PREVIEW !== 'true') {
  const manifest = JSON.parse(await readFile(fileURLToPath(new URL('../template.json', import.meta.url)), 'utf8'));
  const pages = manifest.pages.filter((page) => page.indexable).map((page) => page.path);
  await mkdir(outputDir, { recursive: true });
  const urls = pages.map((page) => `<url><loc>${new URL(page, siteUrl).href.replaceAll('&', '&amp;')}</loc></url>`).join('');
  await writeFile(path.join(outputDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  await writeFile(path.join(outputDir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${new URL('sitemap.xml', siteUrl).href}\n`);
}
