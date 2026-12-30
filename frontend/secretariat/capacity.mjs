export function valid(r, now = Date.now()) {
  return (
    Number.isFinite(r?.hours) &&
    r.hours >= 0 &&
    Number.isSafeInteger(r.at) &&
    r.at <= now &&
    new Date(r.at).toISOString().slice(0, 7) ===
      new Date(now).toISOString().slice(0, 7)
  )
}
export const status = (h) =>
  h >= 100
    ? 'Allowance reached'
    : h >= 80
      ? 'Critical'
      : h >= 50
        ? 'Safety target reached'
        : 'Within target'
export function parseUsage(output) {
  const match = output.match(
    /^\s*BCU-hours this month\s*:?\s+(\d+(?:\.\d+)?)(?=\s|$|\/)/im,
  )
  if (!match || !Number.isFinite(Number(match[1])))
    throw Error('Unable to read Amplify usage')
  return Number(match[1])
}
