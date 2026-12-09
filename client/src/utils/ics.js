// Pure-JS iCalendar (.ics) export for a booked appointment: no libraries.
import i18n from '../i18n';

const toUtcStamp = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

// RFC 5545 text escaping.
const escapeText = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Content lines are folded at 75 octets (approximated by characters) with CRLF + space.
const fold = (line) => {
  const parts = [line.slice(0, 75)];
  for (let i = 75; i < line.length; i += 74) parts.push(line.slice(i, i + 74));
  return parts.join('\r\n ');
};

export function buildIcs({ appointment, business }) {
  const description = [
    i18n.t('ics.serviceWith', { service: appointment.service.title, staff: appointment.staff.name }),
    appointment.notes && `${i18n.t('ics.notes')}: ${appointment.notes}`,
    i18n.t('ics.reference', { id: appointment.id }),
  ]
    .filter(Boolean)
    .join('\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mini-SaaS//Appointments//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:appointment-${appointment.id}@mini-saas`,
    `DTSTAMP:${toUtcStamp(new Date().toISOString())}`,
    `DTSTART:${toUtcStamp(appointment.startAt)}`,
    `DTEND:${toUtcStamp(appointment.endAt)}`,
    `SUMMARY:${escapeText(`${appointment.service.title} - ${business.name}`)}`,
    `DESCRIPTION:${escapeText(description)}`,
    business.address && `LOCATION:${escapeText(`${business.name}, ${business.address}`)}`,
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(i18n.t('ics.reminder'))}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);

  return `${lines.map(fold).join('\r\n')}\r\n`;
}

export function downloadIcs(booking) {
  const blob = new Blob([buildIcs(booking)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `appointment-${booking.appointment.id}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
