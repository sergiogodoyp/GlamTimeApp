// Borradores de formularios: se conservan al vencer la sesión (HU-002 CA-09).
export const Drafts = {
  save(key: string, v: unknown) { try { localStorage.setItem('glamtime.draft.' + key, JSON.stringify(v)); } catch { /* sin almacenamiento */ } },
  load<T>(key: string): T | null { try { const s = localStorage.getItem('glamtime.draft.' + key); return s ? (JSON.parse(s) as T) : null; } catch { return null; } },
  clear(key: string) { try { localStorage.removeItem('glamtime.draft.' + key); } catch { /* sin almacenamiento */ } },
};
