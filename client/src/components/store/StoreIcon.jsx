const paths = {
  bag: 'M4 8h16l1 13H3L4 8Zm4 2V6a4 4 0 1 1 8 0v4',
  heart: 'M20.8 4.9a5.2 5.2 0 0 0-7.3 0L12 6.4l-1.5-1.5a5.2 5.2 0 0 0-7.3 7.3l1.5 1.5L12 21l7.3-7.3 1.5-1.5a5.2 5.2 0 0 0 0-7.3Z',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
  search: 'M16 16l4 4M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  home: 'm3 10 9-7 9 7v11h-6v-7H9v7H3V10Z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  list: 'M3 6h18M3 12h18M3 18h18',
  chevron: 'm6 9 6 6 6-6',
  close: 'm6 6 12 12M18 6 6 18',
  pin: 'M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Zm-4.5 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 1 1 8 0v4m-4 5v1',
  check: 'm5 12 4 4L19 6',
  package: 'm12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm-8 4.5 8 4.5 8-4.5M12 12v9M8 5.25l8 4.5',
  truck: 'M3 6h12v12H3zM15 10h3l3 3v5h-6M7 18v1m11-1v1M5 20h4m7 0h4',
  alert: 'M12 8v5m0 3h.01M12 3l9 17H3L12 3Z',
  chat: 'M20 11a8 8 0 0 1-8 8 9 9 0 0 1-3-.6L5 20l1-3.3A8 8 0 1 1 20 11ZM9 11h.01m3 0h.01m3 0h.01',
};

export function StoreIcon({ name, className = 'size-5' }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d={paths[name]} />
  </svg>;
}
