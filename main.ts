import { Hono } from "hono";
import { serveStatic } from "hono/deno";

/* ------------------------------------------------------------------ */
/*  Security headers — applied to every HTTP response.                */
/*                                                                     */
/*  Content-Security-Policy is tuned to the site's actual resources:   */
/*    - 'self'            -> bundled JS/CSS, logo, favicon, manifest   */
/*    - Convex origin     -> API calls (fetch) + realtime WebSocket    */
/*                           (wss) + product images served from        */
/*                           Convex storage (fantastic-roadrunner-877) */
/*    - Google Fonts      -> fonts.googleapis.com (CSS) +              */
/*                           fonts.gstatic.com (font files)            */
/*    - sha256-…          -> the inline JSON-LD structured-data        */
/*                           <script> in index.html (SEO only).        */
/*                           If that script's content is ever edited,  */
/*                           recompute the hash with:                  */
/*                           node -e "const fs=require('fs'),c=require('crypto');const h=fs.readFileSync('index.html','utf8');const m=h.match(/<script type=\"application\/ld\+json\">([\s\S]*?)<\/script>/);console.log('sha256-'+c.createHash('sha256').update(m[1]).digest('base64'))" */
/*    - blob:/data:       -> admin product image-upload previews       */
/*    - style-src         -> 'unsafe-inline' is required by runtime    */
/*                           inline-style libraries (framer-motion,    */
/*                           sonner). Script execution stays strict.   */
/*                                                                     */
/*  If the Google Maps embed (mapsEmbed in src/lib/store-data.ts) is   */
/*  ever rendered as an <iframe>, add: frame-src https://maps.google.com */
/* ------------------------------------------------------------------ */
const CONVEX_ORIGIN = "https://fantastic-roadrunner-877.convex.cloud";
const CONVEX_WS_ORIGIN = "wss://fantastic-roadrunner-877.convex.cloud";

const SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": [
    "default-src 'self'",
    `script-src 'self' 'sha256-9NEsU8xMBXJbg4CpadZ8phDKiGXAUzHgaqXkBeycnKM='`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    `img-src 'self' data: blob: ${CONVEX_ORIGIN}`,
    `connect-src 'self' ${CONVEX_ORIGIN} ${CONVEX_WS_ORIGIN}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; "),
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), " +
    "serial=(), battery=(), ambient-light-sensor=(), accelerometer=(), " +
    "gyroscope=(), magnetometer=(), midi=(), fullscreen=(), " +
    "display-capture=(), picture-in-picture=(), clipboard-read=(), " +
    "clipboard-write=()",
};

const app = new Hono();

// Apply the security headers to every response (HTML, JS, CSS, images, …).
app.use("*", async (c, next) => {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    c.header(name, value);
  }
  await next();
});

// 1) Serve anything in /assets/**
app.use("/assets/*", serveStatic({ root: "./dist/assets" }));

// 2) Catch *all* other files in dist (CSS, JS, images, etc.)
app.use("*", serveStatic({ root: "./dist" }));

// 3) Fallback to index.html for the SPA
app.get("*", serveStatic({ path: "./dist/index.html" }));

Deno.serve(app.fetch);
