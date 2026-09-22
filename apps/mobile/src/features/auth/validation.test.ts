import { loginSchema, registerSchema } from './validation';

describe('auth validation schemas', () => {
  it('rejects invalid emails', () => {
    expect(loginSchema.safeParse({ email: 'not-an-email', password: 'x' }).success).toBe(false);
    expect(registerSchema.safeParse({ email: 'not-an-email', password: 'password123' }).success).toBe(
      false,
    );
  });

  it('accepts valid credentials', () => {
    expect(
      loginSchema.safeParse({ email: 'user@example.com', password: 'x' }).success,
    ).toBe(true);
    expect(
      registerSchema.safeParse({ email: 'user@example.com', password: 'password123' }).success,
    ).toBe(true);
  });

  it('enforces the 8-character password policy on registration', () => {
    const result = registerSchema.safeParse({ email: 'user@example.com', password: 'short' });

    expect(result.success).toBe(false);
  });
});
