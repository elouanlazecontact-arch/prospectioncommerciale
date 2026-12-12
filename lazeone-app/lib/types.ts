export type Role = 'admin' | 'member';
export type MemberStatus = 'active' | 'disabled';
export type CompanyStatus = 'trial' | 'active' | 'suspended';
export interface Profile { id: string; email: string; full_name: string; is_super_admin: boolean; created_at?: string }
export interface Module { key: string; name: string; description: string; price_monthly: number; sort_order: number; is_active: boolean }
export interface Company { id: string; name: string; siret: string; contact_email: string; address: string; postal_code: string; city: string; phone: string; sector: string; status: CompanyStatus; seats: number; notes?: string; created_at: string }
export interface Membership { company_id: string; user_id: string; role: Role; status: MemberStatus; created_at: string }
export interface Member extends Membership { email: string; full_name: string }
export interface Invitation { id: string; company_id: string; email: string; role: Role; created_at: string; expires_at: string; accepted_at: string | null }
export interface AuditEntry { id: number; company_id: string; actor: string | null; action: string; detail: string; created_at: string; actor_email?: string }
export interface CompanyModule { company_id: string; module_key: string; enabled: boolean }
export interface CompanyRow extends Company { modules: string[]; members: number; admins: number; pending: number }
export interface MyCompany { company: Company; role: Role; status: MemberStatus; modules: string[] }
export interface NewCompany { name: string; siret: string; contact_email: string; address: string; postal_code: string; city: string; phone: string; sector: string; status: CompanyStatus; seats: number; notes: string; modules: string[]; admin_email: string }
export interface ModuleDoc { data: Record<string, unknown> | null; version: number; updated_at: string | null; updated_by: string | null }
export interface ModuleBackup { id: number; version: number; created_at: string }
