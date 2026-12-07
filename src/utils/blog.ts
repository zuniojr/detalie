// Helper para processamento dos posts do blog importados
import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';

const allImages = import.meta.glob<{ default: ImageMetadata | string }>(
  '/src/content/posts/**/*.{png,jpg,jpeg,webp,svg,gif}',
  { eager: true }
);

const assetImages = import.meta.glob<{ default: ImageMetadata | string }>(
  '/src/assets/images/**/*.{png,jpg,jpeg,webp}',
  { eager: true }
);

// Não usar metadata.src direto: quando a mesma imagem existe em mais de um
// post (conteúdo idêntico), o Vite deduplica o asset e o arquivo original
// pode não ser emitido no build, gerando capa quebrada. getImage() emite
// a variante otimizada e devolve a URL que realmente existe no dist.
async function resolveImage(img: ImageMetadata | string | undefined): Promise<string> {
  if (!img) return '';
  if (typeof img === 'string') return img;
  if (img.format === 'svg' || img.format === 'gif') return img.src;
  const optimized = await getImage({ src: img, width: 1200, format: 'webp' });
  return optimized.src;
}

async function getFallbackImage(): Promise<string> {
  const hero = assetImages['/src/assets/images/hero.webp'] || assetImages['/src/assets/images/logo.png'];
  return resolveImage(hero?.default);
}

export async function getPostCoverImage(postSlug: string, coverImageName?: string): Promise<string> {
  if (!coverImageName) {
    return getFallbackImage();
  }

  if (
    coverImageName.startsWith('http://') ||
    coverImageName.startsWith('https://') ||
    coverImageName.startsWith('/')
  ) {
    return coverImageName;
  }

  // Limpar prefixos caso existam
  const cleanImgName = coverImageName.replace(/^(\.\.\/)+assets\/images\//, '');
  if (cleanImgName !== coverImageName) {
    // É uma imagem da pasta de assets globais
    const assetMatch = assetImages[`/src/assets/images/${cleanImgName}`];
    if (assetMatch) {
      return resolveImage(assetMatch.default);
    }
    return getFallbackImage();
  }

  // Tentar encontrar na pasta de imagens do próprio post
  const keyWithImages = `/src/content/posts/${postSlug}/images/${coverImageName}`;
  const keyDirect = `/src/content/posts/${postSlug}/${coverImageName}`;

  const match = allImages[keyWithImages] || allImages[keyDirect];
  if (match) {
    return resolveImage(match.default);
  }

  return getFallbackImage();
}

export interface PostMeta {
  slug: string;
  rawId: string;
  title: string;
  pubDate: Date;
  author: string;
  tags: string[];
  description: string;
  coverImage: string;
  coverPosition?: string;
  readTime: string;
}

export async function getPostMeta(post: any): Promise<PostMeta> {
  const rawId = post.id;
  const cleanSlug = post.id.replace(/\/index$/, '').replace(/\.md$/, '');
  const title = post.data.title || 'Artigo Detaliê Móveis';
  const pubDate = post.data.pubDate || post.data.date || new Date('2025-05-01');
  const author = post.data.author || 'Levi Junior';
  
  let rawTags: any[] = [];
  if (Array.isArray(post.data.tags)) {
    rawTags = post.data.tags;
  } else if (typeof post.data.tags === 'string' && post.data.tags.trim()) {
    rawTags = [post.data.tags];
  } else if (Array.isArray(post.data.categories)) {
    rawTags = post.data.categories;
  } else if (typeof post.data.categories === 'string' && post.data.categories.trim()) {
    rawTags = [post.data.categories];
  }

  let tags = rawTags
    .filter(Boolean)
    .map((t: any) => String(t).replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()));

  if (tags.length === 0) {
    tags = ['Móveis Planejados'];
  }

  let description = post.data.description;
  if (!description && post.body) {
    const cleanBody = post.body
      .replace(/^[#*->\s]+.*$/gm, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/!\[.*?\]\(.*?\)/g, '')
      .trim();
    description = cleanBody.slice(0, 160) + (cleanBody.length > 160 ? '...' : '');
  }
  if (!description) {
    description = 'Confira este artigo no blog da Detaliê Móveis Sob Medida em Navegantes e região.';
  }

  const wordCount = post.body ? post.body.trim().split(/\s+/).length : 300;
  const readTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));
  const readTime = `${readTimeMinutes} min de leitura`;

  const coverImage = await getPostCoverImage(cleanSlug, post.data.coverImage);

  return {
    slug: cleanSlug,
    rawId,
    title,
    pubDate,
    author,
    tags,
    description,
    coverImage,
    coverPosition: post.data.coverPosition,
    readTime,
  };
}
