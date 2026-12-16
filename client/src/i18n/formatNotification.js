import i18n from './index';

// The API (and seed) store notification text in English. Each rule recognises one English template,
// pulls out its dynamic values and maps it to `notifications.content.<key>.{title,message}`.
// Anything that does not match falls back to the raw title / message.
const RULES = [
  { key: 'newBooking', re: /^New booking: (.+?) booked (.+) for (.+)$/, vars: ['client', 'service', 'when'] },
  { key: 'walkIn', re: /^Walk-in: (.+?) was booked for (.+) on (.+)$/, vars: ['client', 'service', 'when'] },
  { key: 'bookingConfirmed', re: /^Booking confirmed at (.+?): (.+) on (.+)$/, vars: ['business', 'service', 'when'] },
  { key: 'customerCancelled', re: /^(.+?) cancelled their (.+) booking \((.+)\)$/, vars: ['client', 'service', 'when'] },
  { key: 'customerRescheduled', re: /^(.+?) rescheduled (.+) to (.+)$/, vars: ['client', 'service', 'when'] },
  { key: 'visitCompleted', re: /^Your visit at (.+) is complete — leave a verified review!$/, vars: ['business'] },
  { key: 'appointmentCancelled', re: /^Your appointment at (.+) was cancelled$/, vars: ['business'] },
  { key: 'appointmentRestored', re: /^Your appointment at (.+) was restored$/, vars: ['business'] },
  { key: 'newReview', re: /^New (\d)★ verified review from (.+)$/, vars: ['rating', 'customer'] },
  { key: 'waitlistSlotOpened', re: /^A slot opened up at (.+) on (\w{3}, \w{3} \d{1,2}) — book now!$/, vars: ['business', 'when'] },
  { key: 'reviewReply', re: /^(.+) replied to your review$/, vars: ['business'] },
];

const WEEKDAYS = { Sun: 'Paz', Mon: 'Pzt', Tue: 'Sal', Wed: 'Çar', Thu: 'Per', Fri: 'Cum', Sat: 'Cmt' };
const MONTHS = { Jan: 'Oca', Feb: 'Şub', Mar: 'Mar', Apr: 'Nis', May: 'May', Jun: 'Haz', Jul: 'Tem', Aug: 'Ağu', Sep: 'Eyl', Oct: 'Eki', Nov: 'Kas', Dec: 'Ara' };

/** Localises the server's "Mon, Dec 8 at 10:00" / "tomorrow at 11:00" / "Fri at 14:30" fragments. */
function localizeWhen(when, lng) {
  if (lng !== 'tr') return when;
  let m = when.match(/^(\w{3}), (\w{3}) (\d{1,2}) at (\d{2}:\d{2})$/);
  if (m && WEEKDAYS[m[1]] && MONTHS[m[2]]) return `${m[3]} ${MONTHS[m[2]]} ${WEEKDAYS[m[1]]}, ${m[4]}`;
  m = when.match(/^(\w{3}), (\w{3}) (\d{1,2})$/);
  if (m && WEEKDAYS[m[1]] && MONTHS[m[2]]) return `${m[3]} ${MONTHS[m[2]]} ${WEEKDAYS[m[1]]}`;
  m = when.match(/^(today|tomorrow) at (\d{2}:\d{2})$/);
  if (m) return `${m[1] === 'today' ? 'bugün' : 'yarın'} ${m[2]}`;
  m = when.match(/^(\w{3}) at (\d{2}:\d{2})$/);
  if (m && WEEKDAYS[m[1]]) return `${WEEKDAYS[m[1]]} ${m[2]}`;
  return when;
}

/** Returns `{ title, message }` in the active language for a notification from the API. */
export default function formatNotification(item, t = i18n.t.bind(i18n)) {
  const lng = i18n.language;
  for (const rule of RULES) {
    const match = item.message.match(rule.re);
    if (!match) continue;
    const params = {};
    rule.vars.forEach((name, i) => {
      params[name] = name === 'when' ? localizeWhen(match[i + 1], lng) : match[i + 1];
    });
    const base = `notifications.content.${rule.key}`;
    return { title: t(`${base}.title`), message: t(`${base}.message`, params) };
  }
  return { title: item.title, message: item.message };
}
