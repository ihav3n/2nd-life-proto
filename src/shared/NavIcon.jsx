const paths = {
  back: 'M14.75 5.25 8 12l6.75 6.75',
  next: 'M9.25 5.25 16 12l-6.75 6.75',
  down: 'M5.5 9 12 15.5 18.5 9',
  pronouns: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 1 0 0 9ZM4.5 21c.3-3.8 3-6 7.5-6s7.2 2.2 7.5 6',
  portrait: 'M12 2 21 7v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5M12 12v10',
  cards: 'M10 4h8q2 0 2 2v12q0 2-2 2h-8q-2 0-2-2V6q0-2 2-2ZM5 6l-1.5.5Q2 7 2.5 9L5 19',
  close: 'M5.8 5.8 18.2 18.2M18.2 5.8 5.8 18.2',
  edit: 'M14.8 5.3 18.7 9.2M4 20l4.4-1 11.3-11.3a2.75 2.75 0 0 0-3.9-3.9L4.5 15.1 4 20Z',
  hint: 'M10.3 21h3.4M9.5 17.75h5c0-3.2 4.25-3.9 4.25-8.6a6.75 6.75 0 1 0-13.5 0c0 4.7 4.25 5.4 4.25 8.6ZM8.8 9a3.3 3.3 0 0 1 3.1-3.2',
  settings: 'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  email: 'M6.5 4.75h11Q22 4.75 22 9v6q0 4.25-4.5 4.25h-11Q2 19.25 2 15V9q0-4.25 4.5-4.25ZM3 6.8l7.2 5.4q1.8 1.4 3.6 0L21 6.8',
};

export function NavIcon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
