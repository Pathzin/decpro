import type { ReactNode } from "react";
export type IconName = "dashboard" | "events" | "clients" | "inventory" | "suppliers" | "quotes" | "finance" | "calendar" | "settings" | "pin" | "camera" | "video" | "flower" | "chat" | "heart" | "chair" | "car" | "chef" | "cake" | "clothing" | "makeup" | "scissors" | "cutlery" | "headphones" | "light" | "microphone" | "envelope" | "shield" | "glass";
const paths: Record<IconName | "search" | "bell", ReactNode> = {
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4M12 2V1"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  chair: <><path d="M6 12V4h12v8M4 12h16v5H4zM6 17v4M18 17v4"/></>,
  car: <><path d="m4 10 2-6h12l2 6M3 10h18v8H3zM5 18v3M19 18v3M6 14h2M16 14h2"/></>,
  chef: <><path d="M7 14C1 12 3 5 8 6c0-5 8-5 8 0 5-1 7 6 1 8v7H7zM7 17h10"/></>,
  cake: <><path d="M4 12h16v9H4zM4 15c3 4 5-4 8 0s5-4 8 0M8 12V8M16 12V8M8 5V3M16 5V3"/></>,
  clothing: <path d="m8 3 4 3 4-3 6 5-3 4-3-2v11H8V10l-3 2-3-4 6-5Z"/>,
  makeup: <><path d="M5 12h6v9H5zM6 12V5l4-2v9M16 11l5-5M15 12l3 3-6 6-3-3z"/></>,
  scissors: <><circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="m8 15 12-12M16 15 4 3"/></>,
  cutlery: <><path d="M4 3v6c0 4 6 4 6 0V3M7 3v18M18 3c-5 4-4 9 0 9V3v18"/></>,
  headphones: <><path d="M3 14v-3a9 9 0 0 1 18 0v3"/><rect x="2" y="12" width="5" height="9" rx="2"/><rect x="17" y="12" width="5" height="9" rx="2"/></>,
  light: <><path d="M9 18h6M9 21h6M8 14a6 6 0 1 1 8 0l-1 2H9z"/></>,
  microphone: <><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></>,
  envelope: <><rect x="2" y="5" width="20" height="14" rx="2"/><path d="m2 6 10 8L22 6"/></>,
  shield: <><path d="m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6zM8 12l3 3 5-6"/></>,
  glass: <><path d="M5 3h14v5a7 7 0 0 1-14 0zM5 7h14M12 15v7M7 22h10"/></>,
  camera: <><path d="M8 6 10 3h4l2 3h4a2 2 0 0 1 2 2v11H2V8a2 2 0 0 1 2-2h4Z"/><circle cx="12" cy="12" r="4"/></>,
  video: <><rect x="2" y="5" width="14" height="14" rx="2"/><path d="m16 9 6-4v14l-6-4"/></>,
  flower: <><path d="M12 20C3 18 2 12 3 9c4 0 7 3 9 7M12 20c9-2 10-8 9-11-4 0-7 3-9 7M12 17c-6-4-5-10 0-14 5 4 6 10 0 14Z"/></>,
  chat: <path d="M21 11a9 9 0 0 1-9 9c-2 0-4-.6-5-1L2 21l2-5a9 9 0 1 1 17-5Z"/>,
  heart: <path d="M12 21 3 12a5 5 0 0 1 9-7 5 5 0 0 1 9 7l-9 9Z"/>,
  dashboard: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  events: <><path d="M5 10 3 21h18l-2-11H5Z" /><path d="M8 10V8a4 4 0 0 1 8 0v2" /></>,
  clients: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M21 21v-3a6 6 0 0 0-3-5" /></>,
  inventory: <><path d="m12 3 9 5-9 5-9-5 9-5ZM3 8v10l9 5 9-5V8M12 13v10M7 5l9 5" /></>,
  suppliers: <><path d="M3 21V7l7-4v18M10 9h11v12M1 21h22M6 8v1M6 12v1M6 16v1M14 13h3M14 17h3" /></>,
  quotes: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
  finance: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h3" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 11h18M8 15h2M14 15h2" /></>,
  settings: <><path d="m9 3-1 3-3 1 1 3-2 2 2 2-1 3 3 1 1 3h6l1-3 3-1-1-3 2-2-2-2 1-3-3-1-1-3H9Z" /><circle cx="12" cy="12" r="3" /></>,
  pin: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z" /><circle cx="12" cy="10" r="2" /></>,
};
export function Icon({ name }: { name: string }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{Object.hasOwn(paths, name) ? paths[name as IconName] : paths.events}</svg>;
}
