/** What an e-mail link put in the address hash (Meni 18.12): a password reset, or an expired / used link. */
export function readAuthHash(hash: string): { recovery: boolean; linkError: boolean } {
  return { recovery: /(^|[#&])type=recovery(&|$)/.test(hash) && /(^|[#&])access_token=/.test(hash), linkError: /(^|[#&])error_code=/.test(hash) };
}
