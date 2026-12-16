# Jyotifyy · Panchang match

Static website: the visitor enters birth date, time and place; the page computes their
Tithi, Vaar (sunrise-based), Nakshatra, Yoga and Karana in the browser, then finds charts
in Supabase with the same tithi + vaar + nakshatra and shows each person with a short
summary and Wikipedia link. Summary/link come from the database row when present
(`summary`, `wiki_url`), otherwise from Wikipedia's REST summary.

## Files
- `index.html`, `app.js` – the page
- `panchang.js` – Panchang maths (astronomy-engine + Lahiri ayanamsa), shared with the import script
- `config.js` – Supabase URL + public anon key (empty = "database coming soon" message)
- `db/schema.sql` – `charts` table, index and read-only policy
- `scripts/compute-panchang.js` – fills the Panchang columns for every chart once

## Services used from the browser
- Place search: Open-Meteo geocoding (free, no key) – gives lat/lon and time zone
- Summaries: Wikipedia REST `page/summary`
- Matches: Supabase REST (anon key, SELECT only)

## Go live
1. Run `db/schema.sql` in the Supabase SQL editor, import the charts.
2. `npm install` then `SUPABASE_URL=... SUPABASE_SERVICE_KEY=... node scripts/compute-panchang.js`
3. Put the URL and anon key in `config.js`.
4. Deploy the folder as a static site (Vercel / Netlify / any host).
