// GET /api/prayer-times?date=YYYY-MM-DD → that day's five prayer times in Riyadh (Umm al-Qura,
// the same source as trigger_prayer_reminders.js), plus the next day's Fajr, which is when Isha's
// time ends. Times are "HH:MM" in Riyadh time. Public data, so no login is needed.
// Used by src/prayers.js for the on-time prayer bonus and the screen-time prayer check.

const cache = new Map(); // date → { Fajr, Dhuhr, Asr, Maghrib, Isha }; a day's times never change

async function timingsFor(date) {
    if (cache.has(date)) return cache.get(date);
    const [y, m, d] = date.split('-');
    const res = await fetch(`https://api.aladhan.com/v1/timingsByCity/${d}-${m}-${y}?city=Riyadh&country=Saudi%20Arabia&method=4`);
    if (!res.ok) throw new Error(`Prayer times service answered ${res.status}`);
    const { data } = await res.json();
    const times = {};
    for (const p of ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']) {
        // Usually "05:12", sometimes with a zone suffix such as "05:12 (+03)".
        const match = /(\d{1,2}):(\d{2})/.exec(data?.timings?.[p] || '');
        if (!match) throw new Error(`No ${p} time in the answer`);
        times[p] = `${match[1].padStart(2, '0')}:${match[2]}`;
    }
    if (cache.size > 60) cache.clear();
    cache.set(date, times);
    return times;
}

export default async function handler(req, res) {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

    const date = String(req.query?.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
        return res.status(400).json({ error: 'date must be YYYY-MM-DD' });
    }
    const next = new Date(Date.parse(`${date}T00:00:00Z`) + 864e5).toISOString().slice(0, 10);

    try {
        const [times, nextTimes] = await Promise.all([timingsFor(date), timingsFor(next)]);
        return res.status(200).json({ date, times, nextFajr: { date: next, time: nextTimes.Fajr } });
    } catch (err) {
        console.error('prayer-times:', err.message);
        return res.status(502).json({ error: 'Could not get prayer times' });
    }
}
