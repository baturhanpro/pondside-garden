/**
 * What the visitor has found. Kept out of the scene graph entirely — this is
 * plain state that the field guide reads and the world writes to.
 */
const STORAGE_KEY = 'pondside.finds';

export class Discovery {
  constructor() {
    this.found = new Set();
    this.listeners = new Set();
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) JSON.parse(raw).forEach((id) => this.found.add(id));
    } catch (e) { /* ignore malformed or unavailable storage */ }
  }

  persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.found]));
    } catch (e) { /* ignore */ }
  }

  has(id) {
    return this.found.has(id);
  }

  /** Returns true when this is a first-time find. */
  add(id) {
    if (this.found.has(id)) return false;
    this.found.add(id);
    this.persist();
    this.listeners.forEach((fn) => fn(id, this.found.size));
    return true;
  }

  clear() {
    this.found.clear();
    this.persist();
    this.listeners.forEach((fn) => fn(null, 0));
  }

  get count() {
    return this.found.size;
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}
