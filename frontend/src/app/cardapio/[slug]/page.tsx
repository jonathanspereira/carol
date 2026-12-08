import type { Metadata } from 'next';
import { API_BASE_URL, APP_NAME } from '@/config';
import { PublicMenuView } from '@/components/public-menu/PublicMenuView';
import type { PublicMenuResponse } from '@/types/public-menu';

export const dynamic = 'force-dynamic';

async function fetchInitialMenu(slug: string): Promise<PublicMenuResponse | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/public/menus/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: PublicMenuResponse } | PublicMenuResponse;
    return 'data' in json && json.data ? json.data : (json as PublicMenuResponse);
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const menu = await fetchInitialMenu(params.slug);
  const title = menu ? `${menu.company.name} — Cardápio Online | ${APP_NAME}` : `Cardápio Online | ${APP_NAME}`;
  const description =
    menu?.company.description ||
    (menu ? `Confira o cardápio online e faça seu pedido em ${menu.company.name}.` : 'Cardápio online CAROL');
  const images = menu?.company.bannerUrl || menu?.company.logoUrl ? [menu.company.bannerUrl ?? menu.company.logoUrl!] : [];

  return {
    title,
    description,
    alternates: { canonical: `/cardapio/${params.slug}` },
    openGraph: {
      title,
      description,
      type: 'website',
      ...(images.length ? { images } : {}),
    },
  };
}

export default async function PublicMenuPage({ params }: { params: { slug: string } }) {
  const initialMenu = await fetchInitialMenu(params.slug);
  return <PublicMenuView slug={params.slug} initialMenu={initialMenu} />;
}
