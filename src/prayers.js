// Prayer rules for prayer tasks (tasks.task_type = 'prayer'), in Riyadh time:
// - A prayer done within its time, from its adhan until the next prayer's adhan (Isha: until the
//   next day's Fajr), earns double the task's reward.
// - Screen time or PlayStation time can only be asked for once every prayer whose time has
//   already come today is done.
// Which prayer a task is comes from its title, with the same keywords as api/trigger_prayer_reminders.js.

export const PRAYERS = [
    { name: 'Fajr', label: 'الفجر', keywords: ['فجر', 'fajr'] },
    { name: 'Dhuhr', label: 'الظهر', keywords: ['ظهر', 'dhuhr', 'zuhr'] },
    { name: 'Asr', label: 'العصر', keywords: ['عصر', 'asr'] },
    { name: 'Maghrib', label: 'المغرب', keywords: ['مغرب', 'maghrib'] },
    { name: 'Isha', label: 'العشاء', keywords: ['عشاء', 'isha'] },
];

export const ON_TIME_MULTIPLIER = 2;

// The prayer a task is for, or null when it isn't a prayer task or its title names none.
export function prayerOf(task) {
    if (!task || task.task_type !== 'prayer') return null;
    const title = (task.title || '').toLowerCase();
    return PRAYERS.find(p => p.keywords.some(k => title.includes(k))) || null;
}

const cache = {}; // date → promise of the /api/prayer-times answer

// { date, times: { Fajr: 'HH:MM', ... }, nextFajr: { date, time } } for a Riyadh date.
export function getPrayerTimes(date) {
    if (!cache[date]) {
        cache[date] = fetch(`/api/prayer-times?date=${date}`)
            .then(async res => {
                const data = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(data.error || `Prayer times failed (${res.status})`);
                return data;
            })
            .catch(err => {
                delete cache[date]; // try again next time
                throw err;
            });
    }
    return cache[date];
}

// Riyadh has no daylight saving, so a Riyadh date and time is always +03:00.
const riyadhInstant = (date, hhmm) => new Date(`${date}T${hhmm}:00+03:00`);

// When the prayer's time starts and ends, as Dates.
export function prayerWindow(prayerTimes, prayerName) {
    const i = PRAYERS.findIndex(p => p.name === prayerName);
    const start = riyadhInstant(prayerTimes.date, prayerTimes.times[prayerName]);
    const end = i < PRAYERS.length - 1
        ? riyadhInstant(prayerTimes.date, prayerTimes.times[PRAYERS[i + 1].name])
        : riyadhInstant(prayerTimes.nextFajr.date, prayerTimes.nextFajr.time);
    return { start, end };
}

export function isOnTime(prayerTimes, prayerName, doneAt) {
    if (!prayerTimes || !doneAt) return false;
    const { start, end } = prayerWindow(prayerTimes, prayerName);
    const t = new Date(doneAt);
    return t >= start && t < end;
}

// The points a task occurrence pays: double for a prayer done within its time.
// occurrence: { scheduled_date, completed_at, tasks: { title, reward, task_type } }.
// When the prayer times can't be fetched it pays the normal reward, so approving never gets stuck.
export async function rewardFor(occurrence, doneAt = occurrence.completed_at) {
    const base = Number(occurrence.tasks?.reward || 0);
    const prayer = prayerOf(occurrence.tasks);
    if (!prayer || base <= 0 || !doneAt || !occurrence.scheduled_date) return { amount: base, onTime: false };
    try {
        const times = await getPrayerTimes(occurrence.scheduled_date);
        const onTime = isOnTime(times, prayer.name, doneAt);
        return { amount: onTime ? base * ON_TIME_MULTIPLIER : base, onTime };
    } catch (err) {
        console.error('Prayer times unavailable, paying the normal reward:', err);
        return { amount: base, onTime: false };
    }
}

const DONE = ['waiting_parent', 'approved', 'completed'];

// Today's prayers whose time has come but whose task is still not done, for one kid.
// occurrences: today's task_occurrences with { status, tasks: { title, task_type } }.
// A prayer with no task for this kid today is not asked for.
export function missedPrayers(prayerTimes, occurrences, now = new Date()) {
    return PRAYERS.filter(p => {
        if (riyadhInstant(prayerTimes.date, prayerTimes.times[p.name]) > now) return false;
        const own = occurrences.filter(o => prayerOf(o.tasks)?.name === p.name);
        return own.length > 0 && own.some(o => !DONE.includes(o.status));
    });
}

// Kids with their own Arabic voice clips (public/sounds/, scripts/gen-pray-first-clips.sh), keyed
// by users.name lowercased, letters and digits only; female for the Arabic grammar of the text.
const KIDS = { yahia: { ar: 'يحيى', female: false }, farida: { ar: 'فريدة', female: true } };
export const kidSlug = (name) => (name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const kidProfile = (name) => KIDS[kidSlug(name)] || null;

let playing = null;
// Plays public/sounds/<base>_<kid>.mp3, or <base>.mp3 when this kid has no clip of their own.
// Call it from a tap: browsers only allow sound that follows one.
export function playClip(base, kidName, suffix = '') {
    const slug = kidSlug(kidName);
    const generic = `/sounds/${base}${suffix ? `_${suffix}` : ''}.mp3`;
    const own = KIDS[slug] ? `/sounds/${base}_${slug}${suffix ? `_${suffix}` : ''}.mp3` : generic;
    playing?.pause();
    const audio = new Audio(own);
    if (own !== generic) audio.addEventListener('error', () => { playing = new Audio(generic); playing.play().catch(() => {}); }, { once: true });
    playing = audio;
    audio.play().catch(() => {});
}
