/* One-click backup: everything this device holds (including changes that
   haven't reached Supabase yet) as a JSON file. Login tokens and the
   Supabase credentials are left out on purpose. */

export function buildBackup(extra = {}, storage = localStorage) {
  const data = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith('anonvault_')) continue;
    const raw = storage.getItem(key);
    try { data[key] = JSON.parse(raw); } catch { data[key] = raw; }
  }
  return { app: 'AnonVault', exported_at: new Date().toISOString(), ...extra, local: data };
}

export function downloadBackup(extra) {
  const blob = new Blob([JSON.stringify(buildBackup(extra), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `anonvault-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
