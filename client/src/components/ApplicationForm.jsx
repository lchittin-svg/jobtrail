import { useState } from 'react';
import { STATUSES } from '../utils/constants';
import { toDateInput } from '../utils/format';
import { validateApplication } from '../utils/validation';
import Alert from './Alert';
import FormField from './FormField';

const EMPTY = {
  company: '',
  position: '',
  status: 'wishlist',
  location: '',
  jobUrl: '',
  salary: '',
  appliedAt: '',
  notes: '',
};

function toFormValues(application) {
  if (!application) return EMPTY;
  return {
    ...EMPTY,
    ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, application[k] ?? ''])),
    salary: application.salary ?? '',
    appliedAt: toDateInput(application.appliedAt),
  };
}

export default function ApplicationForm({ initialValues, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => toFormValues(initialValues));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors(({ [name]: _removed, ...rest }) => rest);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const clientErrors = validateApplication(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    setFormError('');
    try {
      await onSubmit(values);
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      setFormError(err.message);
      setSubmitting(false);
    }
  };

  const field = (name) => ({
    name,
    value: values[name],
    onChange: handleChange,
    error: errors[name],
  });

  return (
    <form className="form card" onSubmit={handleSubmit} noValidate>
      <Alert>{formError}</Alert>
      <div className="form__grid">
        <FormField label="Company *" {...field('company')} autoFocus />
        <FormField label="Position *" {...field('position')} />
        <FormField label="Status" as="select" {...field('status')}>
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </FormField>
        <FormField label="Location" placeholder="e.g. Remote, London" {...field('location')} />
        <FormField label="Salary (yearly)" type="number" min="0" step="1000" {...field('salary')} />
        <FormField label="Applied on" type="date" {...field('appliedAt')} />
      </div>
      <FormField label="Job posting URL" type="url" placeholder="https://" {...field('jobUrl')} />
      <FormField label="Notes" as="textarea" rows={4} maxLength={2000} {...field('notes')} />
      <div className="form__actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn--primary" disabled={submitting}>
          {submitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
