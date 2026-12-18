import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Alert from '../components/Alert';
import FormField from '../components/FormField';
import { useAuth } from '../context/AuthContext';
import { validateAuth } from '../utils/validation';

/** Shared login / register page; `mode` switches the fields and API call. */
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const handleChange = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validateAuth(values, { isRegister });
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    setFormError('');
    try {
      const { name, email, password } = values;
      await (isRegister ? register({ name, email, password }) : login({ email, password }));
      navigate(location.state?.from?.pathname ?? '/', { replace: true });
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      setFormError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="auth">
      <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
      <p className="muted">Track every job application in one place.</p>
      <form className="card form" onSubmit={handleSubmit} noValidate>
        <Alert>{formError}</Alert>
        {isRegister && (
          <FormField
            label="Name"
            name="name"
            value={values.name}
            onChange={handleChange}
            error={errors.name}
            autoComplete="name"
          />
        )}
        <FormField
          label="Email"
          name="email"
          type="email"
          value={values.email}
          onChange={handleChange}
          error={errors.email}
          autoComplete="email"
        />
        <FormField
          label="Password"
          name="password"
          type="password"
          value={values.password}
          onChange={handleChange}
          error={errors.password}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
        />
        <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
          {submitting ? 'Please wait…' : isRegister ? 'Sign up' : 'Log in'}
        </button>
      </form>
      <p className="muted center">
        {isRegister ? (
          <>
            Already have an account? <Link to="/login">Log in</Link>
          </>
        ) : (
          <>
            New here? <Link to="/register">Create an account</Link>
          </>
        )}
      </p>
    </div>
  );
}
