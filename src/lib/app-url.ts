/** The site's public address for links in emails. APP_URL wins; on Vercel, fall back to the production domain Vercel sets itself, so links never point at localhost in production. */
export function appUrl() {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return (process.env.APP_URL || (vercel ? `https://${vercel}` : "http://localhost:3000")).replace(/\/$/, "");
}
