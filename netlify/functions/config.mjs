// Netlify: tells the page what this site has been set up for. No secrets.
export default async () => Response.json({
  reading: Boolean(Netlify.env.get('ANTHROPIC_API_KEY')),
  passcode: Boolean(Netlify.env.get('RHONA_PASSCODE')),
  googleClientId: Netlify.env.get('GOOGLE_CLIENT_ID') || ''
}, { headers: { 'Cache-Control': 'no-store' } });

export const config = { path: '/api/config' };
