const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const moneyFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });

export const formatDate = (value) => (value ? dateFormatter.format(new Date(value)) : '—');

export const formatSalary = (value) =>
  value === undefined || value === null ? '—' : moneyFormatter.format(value);

/** Converts an ISO date to the yyyy-mm-dd string an <input type="date"> expects. */
export const toDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');
