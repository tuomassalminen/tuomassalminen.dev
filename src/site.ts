export const site = {
  name: 'Tuomas Salminen',
  role: 'Full-stack developer',
  tagline: 'I build web products end to end, from React interfaces to the services behind them.',
  linkedin: 'https://www.linkedin.com/in/tuomas-t-salminen',
  github: 'https://github.com/tuomassalminen',
} as const;

export const sections = [
  { id: 'about', label: 'About' },
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'education', label: 'Education' },
  { id: 'contact', label: 'Contact' },
] as const;
