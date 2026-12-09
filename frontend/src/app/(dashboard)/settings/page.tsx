'use client';
import { SettingsEditor } from '@/features/settings/SettingsEditor';

/** General settings. Menu-specific `cardapio` lives in /menu-settings (Editor de Cardápio). */
export default function SettingsPage() { return <SettingsEditor initialTab="horarios" />; }
