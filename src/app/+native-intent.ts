// The OAuth callback page opens bare syncore:// only to bring the app forward. Routing it to "/" would close the
// Calendar connect sheet that is still polling, so a running app stays on its current screen.
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  return !initial && /^syncore:\/\/\/?$/.test(path) ? null : path;
}
