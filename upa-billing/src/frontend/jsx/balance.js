/* Turns a balance number into a kind and a positive amount.
   balance = bills minus payments. null means "not loaded". */
export function describeBalance(balance) {
  if (balance === null || balance === undefined || Number.isNaN(balance)) {
    return { kind: 'unknown', amount: 0 }
  }
  const cents = Math.round(balance * 100)
  if (cents > 0) return { kind: 'due', amount: cents / 100 }
  if (cents < 0) return { kind: 'credit', amount: -cents / 100 }
  return { kind: 'paid', amount: 0 }
}