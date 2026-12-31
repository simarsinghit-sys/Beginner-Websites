const listeners = new Set();

export const state = {
  user: null,
  authChecked: false,
  unreadNotifications: 0,
  unreadMessages: 0,
  mobileMenuOpen: false,
};

export function setState(patch) {
  Object.assign(state, patch);
  for (const fn of listeners) fn(state);
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const CATEGORIES = [
  "Programming",
  "Web Development",
  "Cybersecurity",
  "Data Science",
  "Graphic Design",
  "UI/UX Design",
  "Digital Marketing",
  "Business",
  "Communication",
  "Photography",
];
