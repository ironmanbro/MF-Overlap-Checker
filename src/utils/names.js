// Short, readable fund labels for charts and tables: "HDFC Flexi Cap (Direct)".
export function shortFundName(name = '') {
  const plan = /direct/i.test(name) ? 'Direct' : /regular/i.test(name) ? 'Regular' : ''
  let n = String(name)
    .replace(/\(erstwhile[^)]*\)/gi, '')
    .replace(/\s*-\s*(Direct|Regular)\s*Plan\b.*$/i, '')
    .replace(/\s*-\s*Growth.*$/i, '')
    .replace(/\bMutual Fund\b/gi, '')
    .replace(/\s+Fund\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
  if (!n) n = String(name).trim() || 'Fund'
  return plan ? `${n} (${plan})` : n
}
