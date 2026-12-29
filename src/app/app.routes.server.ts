import { RenderMode, ServerRoute } from '@angular/ssr';

// Every page (shop and /admin) is pre-built as a static file, so the site
// works on static hosts like Netlify, Vercel or GitHub Pages. The admin page
// only shows "Loading…" until the browser loads the login and live data.
export const serverRoutes: ServerRoute[] = [
  {
    path: '**',
    renderMode: RenderMode.Prerender
  }
];
