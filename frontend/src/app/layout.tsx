import type { Metadata } from 'next'; import '@/styles/globals.css'; import { Providers } from './providers'; import { APP_NAME, APP_TAGLINE } from '@/config';
export const metadata: Metadata = { title: `${APP_NAME} — ${APP_TAGLINE}`, description: 'CAROL — Seu negócio organizado, seu crescimento em movimento.' };
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="pt-BR"><body><Providers>{children}</Providers></body></html>;}
