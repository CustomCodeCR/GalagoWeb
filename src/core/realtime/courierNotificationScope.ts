export function isCourierNotification(type: string): boolean { return /^(courier|galago\.courier)\./i.test(type) }
