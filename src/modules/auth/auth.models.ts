export interface UserSummary {
  id: string;
  name: string;
  email: string;
}

export interface SignInInput {
  email: string;
  password: string;
}

export type SignInResult =
  | { ok: true; user: UserSummary; token: string }
  | { ok: false; code: 'invalid_credentials' };
