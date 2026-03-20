const formatter = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export const formatTimestamp = (iso?: string | null) => {
  if (!iso) return '—';
  try {
    return formatter.format(new Date(iso));
  } catch {
    return iso;
  }
};
