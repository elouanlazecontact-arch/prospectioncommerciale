'use client';
import { Gate } from '@/components/Shell';
export default function SuperLayout({ children }: { children: React.ReactNode }) { return <Gate need="super">{children}</Gate>; }
