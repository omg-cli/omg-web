export function appendVary(headers: Headers, value: string): void {
  const current = headers.get('Vary');
  const values = current?.split(',').map(item => item.trim().toLowerCase()) ?? [];
  if (values.includes('*')) {
    headers.set('Vary', '*');
  } else if (!values.includes(value.toLowerCase())) {
    headers.set('Vary', current ? `${current}, ${value}` : value);
  }
}
