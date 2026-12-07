export function axiomOrigin(configured?: string): string {
  const url = new URL(configured || 'https://axiom.thewriterco.com');
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('The Axiom embed needs an HTTP or HTTPS origin.');
  }
  return url.origin;
}
