import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="empty card">
      <h1>Page not found</h1>
      <Link to="/">Go to the dashboard</Link>
    </div>
  );
}
