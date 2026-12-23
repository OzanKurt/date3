// Classic script on top of dist/date3.global.js. Every date is fixed, so the images do not change between runs.
document.documentElement.dataset.scheme = new URLSearchParams(location.search).get('scheme') ?? 'light';

const day = (month, date, hours = 0, minutes = 0) => new Date(2026, month - 1, date, hours, minutes);

const picker = (id, options) => window.date3(document.getElementById(id), { locale: 'en-GB', ...options });

window.showcase = {
    stay: picker('stay', {
        mode: 'range',
        ranges: {
            'First week': [day(3, 2), day(3, 8)],
            'Long weekend': [day(3, 13), day(3, 16)],
            'Two weeks': [day(3, 16), day(3, 29)],
            'All of March': [day(3, 1), day(3, 31)],
        },
    }),
    arrival: picker('arrival', {}),
    checkin: picker('checkin', { mode: 'time', timeUi: 'dial' }),
    pickup: picker('pickup', { mode: 'datetime', minuteStep: 5, autoApply: false }),
    teslim: picker('teslim', { locale: 'tr', format: 'D MMMM YYYY, dddd', disabledDaysOfWeek: [0, 6] }),
    departure: picker('departure', { mode: 'time', timeUi: 'clock', format: 'hh:mm A', minuteStep: 5 }),
    wakeup: picker('wakeup', { mode: 'time', timeUi: 'lcd' }),
    blackout: picker('blackout', { mode: 'range' }),
};

window.showcase.stay.setRange(day(3, 13), day(3, 16));
window.showcase.arrival.setDate(day(3, 13));
window.showcase.checkin.setDate('14:30');
window.showcase.pickup.setDate(day(3, 13, 11, 45));
window.showcase.teslim.setDate(day(3, 18));
window.showcase.departure.setDate('07:45 PM');
window.showcase.wakeup.setDate('06:30');
window.showcase.blackout.setRange(day(3, 9), day(3, 26));

document.fonts.ready.then(() => {
    document.body.dataset.ready = 'true';
});
