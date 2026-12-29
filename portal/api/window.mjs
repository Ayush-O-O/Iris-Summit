import {day} from './roles.mjs'
export function registrationOpen(event, today = day()) {
  return event?.status === 'Registrations open' &&
    (!event.opens || event.opens <= today) && (!event.closes || event.closes >= today)
}
export function publicWindow(event) {
  const open = registrationOpen(event)
  const upcoming = !event || ['Draft','Published'].includes(event.status) ||
    (event.status === 'Registrations open' && event.opens > day())
  return { open, upcoming: !open && !!upcoming }
}
