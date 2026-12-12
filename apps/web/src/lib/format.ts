export function formatDate(value: string): string {
  return value.slice(0, 10);
}

export function pluralize(count: number, singular: string): string {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}
