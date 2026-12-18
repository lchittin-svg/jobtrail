import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { applicationsApi } from '../api/applications';
import Alert from '../components/Alert';
import ApplicationTable from '../components/ApplicationTable';
import Pagination from '../components/Pagination';
import Spinner from '../components/Spinner';
import StatsCards from '../components/StatsCards';
import { useAsync } from '../hooks/useAsync';
import { useDebounce } from '../hooks/useDebounce';
import { SORT_OPTIONS, STATUSES } from '../utils/constants';

const PAGE_SIZE = 10;

export default function DashboardPage() {
  // Filters live in the URL so they survive refreshes and can be shared.
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const sort = params.get('sort') ?? '-updatedAt';
  const page = Number(params.get('page') ?? 1);

  const [searchInput, setSearchInput] = useState(params.get('search') ?? '');
  const search = useDebounce(searchInput.trim(), 300);

  const updateParams = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    // Any filter change other than paging starts again at page 1.
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };

  useEffect(() => {
    if (search !== (params.get('search') ?? '')) updateParams({ search });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const list = useAsync(
    () => applicationsApi.list({ status, search, sort, page, limit: PAGE_SIZE }),
    [status, search, sort, page],
  );
  const stats = useAsync(() => applicationsApi.stats(), []);

  const hasFilters = Boolean(status || search);

  return (
    <>
      <div className="page-header">
        <h1>Your applications</h1>
        <Link to="/applications/new" className="btn btn--primary">
          + Add application
        </Link>
      </div>

      <Alert onRetry={stats.reload}>{stats.error?.message}</Alert>
      <StatsCards
        stats={stats.data}
        activeStatus={status}
        onSelectStatus={(value) => updateParams({ status: value })}
      />

      <div className="filters">
        <input
          type="search"
          placeholder="Search company, position or location…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          aria-label="Search applications"
        />
        <select
          value={status}
          onChange={(e) => updateParams({ status: e.target.value })}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => updateParams({ sort: e.target.value })}
          aria-label="Sort by"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <Alert onRetry={list.reload}>{list.error?.message}</Alert>
      {list.loading && !list.data && <Spinner />}
      {list.data && list.data.items.length === 0 && (
        <div className="empty card">
          {hasFilters ? (
            <p>No applications match your filters.</p>
          ) : (
            <>
              <p>You haven&apos;t added any applications yet.</p>
              <Link to="/applications/new" className="btn btn--primary">
                Add your first application
              </Link>
            </>
          )}
        </div>
      )}
      {list.data && list.data.items.length > 0 && (
        <div className={list.loading ? 'is-refreshing' : ''}>
          <ApplicationTable items={list.data.items} />
          <Pagination
            page={list.data.pagination.page}
            pages={list.data.pagination.pages}
            onChange={(p) => updateParams({ page: String(p) })}
          />
        </div>
      )}
    </>
  );
}
