// Tells the page what this site has been set up for. Contains no secrets:
// a Google client ID is public by design; the API key and passcode never leave the server.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    reading: Boolean(process.env.ANTHROPIC_API_KEY),
    passcode: Boolean(process.env.RHONA_PASSCODE),
    googleClientId: process.env.GOOGLE_CLIENT_ID || ''
  });
}
