'use client';
import { SettingsEditor } from '@/features/settings/SettingsEditor';

/** Editor de Cardápio — menu-specific management; reuses existing settings components + APIs. */
export default function MenuSettingsPage() { return <SettingsEditor initialTab="cardapio" />; }
