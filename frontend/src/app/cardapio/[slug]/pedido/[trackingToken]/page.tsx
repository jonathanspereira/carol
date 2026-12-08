import type { Metadata } from 'next';
import { APP_NAME } from '@/config';
import { OrderTrackingView } from '@/components/public-menu/tracking/OrderTrackingView';

export const metadata: Metadata = {
  title: `Acompanhar Pedido | ${APP_NAME}`,
  description: 'Acompanhe o status do seu pedido online.',
  robots: { index: false, follow: false },
};

export default function PublicOrderTrackingPage({
  params,
}: {
  params: { slug: string; trackingToken: string };
}) {
  return <OrderTrackingView trackingToken={params.trackingToken} fallbackSlug={params.slug} />;
}
