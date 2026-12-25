import type { ImageMetadata } from 'astro';
import type { Article } from './profile';

const covers = import.meta.glob<{ default: ImageMetadata }>('../assets/covers/*.webp', { eager: true });

export const coverOf = (article: Article) => covers[`../assets/covers/${article.slug}.webp`]!.default;
export const pageOf = (article: Article) => `/writing/${article.slug}/`;
