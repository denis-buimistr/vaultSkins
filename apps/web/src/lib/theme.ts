/** Case cover theme stored by the API as JSON. Safe to use on server and client. */
export interface CaseTheme {
  emblem: string;
  primary: string;
  secondary: string;
  pattern: string;
}

export function parseTheme(raw: string | null | undefined): CaseTheme | null {
  if (!raw) return null;
  try {
    const t = JSON.parse(raw) as CaseTheme;
    return t && t.primary && t.secondary ? t : null;
  } catch {
    return null;
  }
}
