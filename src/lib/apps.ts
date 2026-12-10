import { z } from 'astro/zod';

const text = z.string().trim().min(1);
const sitePath = z.string().regex(/^\/(?!\/)[^\\\s]*$/, 'サイト内のパスを / から指定してください');
const https = z.string().url().startsWith('https://');
const schema = z.object({
  name: text,
  description: text,
  devices: z.array(text).min(1),
  status: z.enum(['preparing', 'published']),
  screenshots: z.array(z.object({
    src: sitePath,
    alt: text,
    caption: text.optional(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  })).max(3).default([]),
  stores: z.array(z.object({ name: text, url: https })).default([]),
  support: z.object({
    label: text,
    href: z.union([https, sitePath, z.string().regex(/^mailto:[^@\s]+@[^@\s]+$/)]).optional(),
  }).default({ label: 'info@sowsei.jp', href: 'mailto:info@sowsei.jp' }),
  privacyPolicy: z.object({
    sections: z.array(z.object({ title: text, paragraphs: z.array(text).min(1) })).min(1),
  }),
}).strict().refine(
  ({ status, stores }) => status === 'published' ? stores.length > 0 : stores.length === 0,
  { path: ['stores'], message: 'published ならストアリンクが必要です。preparing なら空にしてください。' },
);

export type AppEntry = z.infer<typeof schema> & { slug: string };

const entries = import.meta.glob('../data/apps/*.json', { eager: true, import: 'default' });
export const apps: AppEntry[] = Object.entries(entries)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, value]) => {
    const slug = path.split('/').at(-1)!.replace(/\.json$/, '');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new Error(`アプリのファイル名は英小文字・数字・ハイフンのみ: ${path}`);
    }
    const parsed = schema.safeParse(value);
    if (!parsed.success) {
      throw new Error(`${path}: ${parsed.error.issues.map(i => i.path.join('.') + ': ' + i.message).join('; ')}`);
    }
    return { slug, ...parsed.data };
  });
