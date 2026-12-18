import { describe, expect, it } from 'vitest';
import { validateApplication, validateAuth } from './validation';

const blankApp = {
  company: '',
  position: '',
  status: 'wishlist',
  location: '',
  jobUrl: '',
  salary: '',
  appliedAt: '',
  notes: '',
};

describe('validateAuth', () => {
  it('requires name, valid email and an 8+ char password when registering', () => {
    expect(
      validateAuth({ name: ' ', email: 'x', password: 'short' }, { isRegister: true }),
    ).toEqual({
      name: 'Name is required',
      email: 'Enter a valid email address',
      password: 'Password must be at least 8 characters',
    });
  });

  it('only requires a non-empty password when logging in', () => {
    expect(validateAuth({ email: 'a@b.co', password: 'x' }, { isRegister: false })).toEqual({});
    expect(validateAuth({ email: 'a@b.co', password: '' }, { isRegister: false })).toEqual({
      password: 'Password is required',
    });
  });
});

describe('validateApplication', () => {
  it('requires company and position', () => {
    expect(Object.keys(validateApplication(blankApp))).toEqual(['company', 'position']);
  });

  it('rejects negative salaries and malformed URLs', () => {
    const errors = validateApplication({
      ...blankApp,
      company: 'A',
      position: 'B',
      salary: '-5',
      jobUrl: 'acme.com',
    });
    expect(errors).toHaveProperty('salary');
    expect(errors).toHaveProperty('jobUrl');
  });

  it('accepts a valid application', () => {
    expect(
      validateApplication({
        ...blankApp,
        company: 'A',
        position: 'B',
        salary: '50000',
        jobUrl: 'https://acme.com/jobs/1',
      }),
    ).toEqual({});
  });
});
