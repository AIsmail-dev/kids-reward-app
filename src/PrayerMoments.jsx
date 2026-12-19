import React, { useEffect, useMemo } from "react";
import { kidProfile, playClip, ON_TIME_MULTIPLIER } from "./prayers";

const CONFETTI_COLORS = ['#FF6B6B', '#4D96FF', '#6BCB77', '#FFD93D', '#B983FF', '#FF9F45'];

// Full-screen celebration for a prayer done within its time. Tap anywhere to close.
// celebration: { title, reward } — reward is the task's normal reward.
export function PrayerCelebration({ celebration, kidName, onClose }) {
    const profile = kidProfile(kidName);
    const pieces = useMemo(() => Array.from({ length: 70 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.2,
        duration: 2.4 + Math.random() * 2,
        size: 8 + Math.random() * 10,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        round: i % 3 === 0,
        drift: (Math.random() - 0.5) * 160,
    })), [celebration]);

    useEffect(() => {
        if (!celebration) return;
        playClip('prayed_on_time', kidName);
        const timer = setTimeout(onClose, 9000);
        return () => clearTimeout(timer);
    }, [celebration]);

    if (!celebration) return null;
    const points = Number(celebration.reward || 0) * ON_TIME_MULTIPLIER;
    return (
        <div className="prayer-overlay celebrate" onClick={onClose} role="dialog" aria-label="Prayed on time">
            {pieces.map((p, i) => (
                <span key={i} className="confetti" style={{
                    left: `${p.left}%`, width: p.size, height: p.round ? p.size : p.size * 0.45,
                    background: p.color, borderRadius: p.round ? '50%' : 2,
                    animationDelay: `${p.delay}s`, animationDuration: `${p.duration}s`, '--drift': `${p.drift}px`,
                }} />
            ))}
            <div className="prayer-burst">
                <div className="prayer-rays" />
                <div className="prayer-emoji">🕌</div>
                <div className="prayer-stars"><span>⭐</span><span>🌟</span><span>⭐</span></div>
                <h2 dir="rtl">ما شاء الله{profile ? ` يا ${profile.ar}` : ''}! 🎉</h2>
                <p dir="rtl" className="prayer-big">{profile?.female ? 'صليتِ' : 'صليت'} {celebration.title} في وقتها</p>
                <div className="prayer-points">+{points} ⭐ <small>Double points!</small></div>
                <p className="prayer-small">You prayed on time. Your points are added when your parent approves.</p>
                <button className="button button-green">الحمد لله 🤲</button>
            </div>
        </div>
    );
}

// Why screen time is locked: the prayers due but not done yet, with the Arabic voice clip.
// missed: PRAYERS entries (src/prayers.js). onGoPray switches to the Today tab.
export function PrayFirstSheet({ missed, kidName, onClose, onGoPray }) {
    const profile = kidProfile(kidName);
    const f = profile?.female;

    useEffect(() => {
        if (missed?.length) playClip('pray_first', kidName, missed[0].name.toLowerCase());
    }, [missed]);

    if (!missed?.length) return null;
    const names = missed.map(p => p.label).join(' و');
    return (
        <div className="prayer-overlay" onClick={onClose} role="dialog" aria-label="Pray first">
            <div className="prayer-sheet" onClick={e => e.stopPropagation()}>
                <div className="prayer-emoji gentle">🕌</div>
                <h2 dir="rtl">الصلاة أولاً{profile ? ` يا ${profile.ar}` : ''}</h2>
                <p dir="rtl" className="prayer-big">
                    {f ? 'لم تُصلّي' : 'لم تُصلِّ'} <strong>{names}</strong> بعد.
                    {' '}{f ? 'صلّي' : 'صلِّ'} الآن، {f ? 'واضغطي' : 'واضغط'} «Done»، ثم {f ? 'اطلبي' : 'اطلب'} وقت الشاشة مرة أخرى.
                </p>
                <p dir="rtl" className="prayer-verse">﴿إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَوْقُوتًا﴾<br /><small>سورة النساء ١٠٣</small></p>
                <p className="prayer-small">
                    Prayer comes before screen time. Pray {missed.map(p => p.name).join(' & ')}, tap Done on it, then ask again.
                    {' '}If you pray within its time you get double points! ⭐⭐
                </p>
                <button className="button button-green" onClick={onGoPray}>Go to my prayers 🕌</button>
                <div className="row" style={{ marginTop: 8 }}>
                    <button className="button button-ghost button-small" style={{ flex: 1 }} onClick={() => playClip('pray_first', kidName, missed[0].name.toLowerCase())}>🔊 Listen again</button>
                    <button className="button button-ghost button-small" style={{ flex: 1 }} onClick={onClose}>OK</button>
                </div>
            </div>
        </div>
    );
}
