// Pure business rules for customer-initiated changes. No database, no clock of its own: `now` is injected.

/** A customer may cancel or reschedule only while at least this many minutes remain before the start. */
const MIN_NOTICE_MINUTES = 120;

const MS_PER_MIN = 60000;

/**
 * 2-hour rule. True only for a `confirmed` appointment that starts at least 120 minutes from `now`.
 * 119 min -> false, 120 min -> true, past appointments and cancelled / completed / no_show ones -> false.
 *
 * @param {{ status: string, startAt: Date|string|number }} appointment
 * @param {Date} [now]
 */
function canModifyAppointment(appointment, now = new Date()) {
  if (!appointment || appointment.status !== 'confirmed') return false;
  const start = new Date(appointment.startAt).getTime();
  if (Number.isNaN(start)) return false;
  return (start - now.getTime()) / MS_PER_MIN >= MIN_NOTICE_MINUTES;
}

module.exports = { canModifyAppointment, MIN_NOTICE_MINUTES };
