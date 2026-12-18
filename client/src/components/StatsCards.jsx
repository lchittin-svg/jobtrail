import { STATUSES } from '../utils/constants';

export default function StatsCards({ stats, activeStatus, onSelectStatus }) {
  if (!stats) return null;
  return (
    <section className="stats" aria-label="Application statistics">
      <button
        type="button"
        className={`stat ${!activeStatus ? 'stat--active' : ''}`}
        onClick={() => onSelectStatus('')}
      >
        <span className="stat__value">{stats.total}</span>
        <span className="stat__label">Total</span>
      </button>
      {STATUSES.map(({ value, label }) => (
        <button
          type="button"
          key={value}
          className={`stat stat--${value} ${activeStatus === value ? 'stat--active' : ''}`}
          onClick={() => onSelectStatus(activeStatus === value ? '' : value)}
          aria-pressed={activeStatus === value}
        >
          <span className="stat__value">{stats.byStatus[value]}</span>
          <span className="stat__label">{label}</span>
        </button>
      ))}
      <div
        className="stat stat--rate"
        title="Share of submitted applications that reached the interview or offer stage at any point"
      >
        <span className="stat__value">{stats.responseRate}%</span>
        <span className="stat__label">Interview rate</span>
      </div>
    </section>
  );
}
