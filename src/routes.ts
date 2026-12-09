import type { ComponentType } from 'react';

export type Kind = 'static' | 'products' | 'line' | 'product' | 'news' | 'post';
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each page knows the shape of its own JSON
export type Json = any;
export interface PageData { slots: Record<string, string>; json: Json; failed?: boolean }
export interface PageProps { path: string; slug: string; data: PageData }
export interface Route { pattern: RegExp; path?: string; kind: Kind; load: () => Promise<{ default: ComponentType<PageProps> }> }
export interface Match { route: Route; path: string; slug: string; section: string }

const line = () => import('./pages/Line');
const fixed = (path: string, kind: Kind, load: Route['load']): Route => ({ pattern: new RegExp(`^${path}$`), path, kind, load });

/** The one table of public pages. */
export const ROUTES: Route[] = [
  fixed('/', 'static', () => import('./pages/Home')),
  fixed('/products/', 'products', () => import('./pages/Products')),
  fixed('/hawk-thermal-scope-line/', 'line', line),
  fixed('/mini-thermal-scope/', 'line', line),
  fixed('/night-vision-scope/', 'line', line),
  fixed('/components-oem/', 'line', line),
  fixed('/thermal-scopes/', 'static', () => import('./pages/Guide')),
  fixed('/latest-news/', 'news', () => import('./pages/News')),
  fixed('/about-us/', 'static', () => import('./pages/About')),
  fixed('/contact/', 'static', () => import('./pages/Contact')),
  fixed('/careers/', 'static', () => import('./pages/Careers')),
  fixed('/support/', 'static', () => import('./pages/Support')),
  fixed('/privacy/', 'static', () => import('./pages/Privacy')),
  fixed('/404/', 'static', () => import('./pages/NotFound')),
  { pattern: /^\/product\/([a-z0-9][a-z0-9_-]{0,80})\/$/, kind: 'product', load: () => import('./pages/Product') },
  { pattern: /^\/(blog|latest-news)\/([a-z0-9][a-z0-9-]{0,119})\/$/, kind: 'post', load: () => import('./pages/Post') },
];

export function matchRoute(path: string): Match | null {
  for (const route of ROUTES) {
    const m = route.pattern.exec(path);
    if (m) return { route, path, slug: m[m.length - 1].replaceAll('/', ''), section: route.kind === 'post' ? m[1] : '' };
  }
  return null;
}
