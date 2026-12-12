import type { CompanyStatus, Module } from './types';
export const STATUS: Record<CompanyStatus, [string, 'ok' | 'blue' | 'bad']> = { active: ['Actif', 'ok'], trial: ['Essai', 'blue'], suspended: ['Suspendu', 'bad'] };
export const mrr = (c: { modules: string[]; status: CompanyStatus }, mods: Module[]) => c.status === 'active' ? c.modules.reduce((s, k) => s + (mods.find(m => m.key === k)?.price_monthly || 0), 0) : 0;
