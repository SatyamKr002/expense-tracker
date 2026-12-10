
export const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const MIN_MONTH = '2000-01';

export const addMonths = (month, n) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const toDate = (month) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1);
};

export const monthName = (month) => toDate(month).toLocaleString(undefined, { month: 'long' });

export const monthShort = (month) => toDate(month).toLocaleString(undefined, { month: 'short' });

export const monthLong = (month) => toDate(month).toLocaleString(undefined, { month: 'long', year: 'numeric' });
