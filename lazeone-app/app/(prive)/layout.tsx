'use client';
import { AuthProvider } from '@/components/Auth';
import { Gate, Shell } from '@/components/Shell';
export default function PriveLayout({ children }: { children: React.ReactNode }) {
  return <AuthProvider><Gate need="user"><Shell>{children}</Shell></Gate></AuthProvider>;
}
