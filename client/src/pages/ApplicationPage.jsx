import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { applicationsApi } from '../api/applications';
import Alert from '../components/Alert';
import ApplicationForm from '../components/ApplicationForm';
import Spinner from '../components/Spinner';
import StatusBadge from '../components/StatusBadge';
import { useAsync } from '../hooks/useAsync';
import { formatDate } from '../utils/format';

export default function ApplicationPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    data: application,
    error,
    loading,
    reload,
  } = useAsync(() => applicationsApi.get(id), [id]);
  const [editing, setEditing] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [current, setCurrent] = useState(null);

  // After a save, show the server's copy without refetching.
  const app = current?.id === id ? current : application;

  if (loading && !app) return <Spinner />;
  if (error) {
    return (
      <>
        <Alert onRetry={error.status === 404 ? undefined : reload}>{error.message}</Alert>
        <Link to="/">← Back to dashboard</Link>
      </>
    );
  }

  const handleDelete = async () => {
    if (!window.confirm(`Delete the ${app.position} application at ${app.company}?`)) return;
    try {
      await applicationsApi.remove(id);
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(err.message);
    }
  };

  if (editing) {
    return (
      <>
        <h1>Edit application</h1>
        <ApplicationForm
          initialValues={app}
          submitLabel="Save changes"
          onSubmit={async (values) => {
            setCurrent(await applicationsApi.update(id, values));
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      </>
    );
  }

  return (
    <>
      <Link to="/" className="back-link">
        ← Back to dashboard
      </Link>
      <div className="page-header">
        <div>
          <h1>{app.position}</h1>
          <p className="muted">
            {app.company}
            {app.location && ` · ${app.location}`}
          </p>
        </div>
        <div className="actions">
          <button type="button" className="btn btn--ghost" onClick={() => setEditing(true)}>
            Edit
          </button>
          <button type="button" className="btn btn--danger" onClick={handleDelete}>
            Delete
          </button>
        </div>
      </div>
      <Alert>{deleteError}</Alert>

      <div className="detail">
        <section className="card">
          <dl className="details-list">
            <dt>Status</dt>
            <dd>
              <StatusBadge status={app.status} />
            </dd>
            <dt>Applied on</dt>
            <dd>{formatDate(app.appliedAt)}</dd>
            <dt>Salary</dt>
            <dd>{app.salary != null ? app.salary.toLocaleString() : '—'}</dd>
            <dt>Job posting</dt>
            <dd>
              {app.jobUrl ? (
                <a href={app.jobUrl} target="_blank" rel="noreferrer noopener">
                  Open posting ↗
                </a>
              ) : (
                '—'
              )}
            </dd>
          </dl>
          <h2>Notes</h2>
          <p className="notes">{app.notes || <span className="muted">No notes yet.</span>}</p>
        </section>

        <section className="card">
          <h2>Status history</h2>
          <ol className="timeline">
            {[...app.statusHistory].reverse().map((entry, i) => (
              <li key={`${entry.status}-${entry.changedAt}-${i}`}>
                <StatusBadge status={entry.status} />
                <time dateTime={entry.changedAt}>{formatDate(entry.changedAt)}</time>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
