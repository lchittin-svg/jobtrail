// Client-side checks mirror the API rules so users get instant feedback.
// The API still validates everything; these are a convenience, not a guarantee.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateAuth({ name, email, password }, { isRegister }) {
  const errors = {};
  if (isRegister && !name?.trim()) errors.name = 'Name is required';
  if (!EMAIL_RE.test(email?.trim() ?? '')) errors.email = 'Enter a valid email address';
  if (isRegister && (password?.length ?? 0) < 8) {
    errors.password = 'Password must be at least 8 characters';
  } else if (!password) {
    errors.password = 'Password is required';
  }
  return errors;
}

export function validateApplication(values) {
  const errors = {};
  if (!values.company.trim()) errors.company = 'Company is required';
  if (!values.position.trim()) errors.position = 'Position is required';
  if (values.salary !== '' && (Number.isNaN(Number(values.salary)) || Number(values.salary) < 0)) {
    errors.salary = 'Salary must be a positive number';
  }
  if (values.jobUrl.trim()) {
    try {
      new URL(values.jobUrl.trim());
    } catch {
      errors.jobUrl = 'Job URL must be a valid URL (including https://)';
    }
  }
  return errors;
}
