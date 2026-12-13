import type { PaginatedResult } from '../general/general.models.ts';

export interface CompanyUser {
  id: string;
  name: string;
  email: string;
  role: 'administrator' | 'member';
}

export type CompanyUserPage = PaginatedResult<CompanyUser>;

export type ListUsersResult =
  | { ok: true; page: CompanyUserPage }
  | { ok: false; code: 'company_not_found' };

export type GetUserResult =
  | { ok: true; user: CompanyUser }
  | { ok: false; code: 'user_not_found' };
