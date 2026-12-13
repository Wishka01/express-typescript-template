export type AuthEvent =
  | { operation: 'sign_in' | 'sign_out'; result: 'accepted'; userId: string }
  | { operation: 'sign_in'; result: 'rejected' };
