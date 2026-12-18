import { Link } from 'react-router-dom';
import { formatDate, formatSalary } from '../utils/format';
import StatusBadge from './StatusBadge';

export default function ApplicationTable({ items }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Company</th>
            <th>Position</th>
            <th>Status</th>
            <th>Location</th>
            <th className="num">Salary</th>
            <th>Applied</th>
            <th>Updated</th>
          </tr>
        </thead>
        <tbody>
          {items.map((app) => (
            <tr key={app.id}>
              <td>
                <Link to={`/applications/${app.id}`} className="table__link">
                  {app.company}
                </Link>
              </td>
              <td>{app.position}</td>
              <td>
                <StatusBadge status={app.status} />
              </td>
              <td>{app.location || '—'}</td>
              <td className="num">{formatSalary(app.salary)}</td>
              <td>{formatDate(app.appliedAt)}</td>
              <td>{formatDate(app.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
