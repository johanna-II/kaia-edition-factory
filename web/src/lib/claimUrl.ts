export function claimUrl(editionId: number, intalk: boolean, origin?: string): { ios: string; aos: string } {
  const base =
    origin ||
    (typeof window === "undefined" ? "http://127.0.0.1:3000" : window.location.origin);
  const path = `/claim/${editionId}${intalk ? "?intalk_only=true" : ""}`;
  const ios = `${base}${path}`;
  return { ios, aos: ios };
}

export function subscribeOrigin(): () => void {
  return () => undefined;
}

export function readOrigin(): string {
  return window.location.origin;
}

export function serverOrigin(): string {
  return "http://127.0.0.1:3000";
}
