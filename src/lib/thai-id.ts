/** Thai national ID: 13 digits, last one is a mod-11 check digit. */
export function isValidThaiId(id: string) {
  if (!/^\d{13}$/.test(id)) return false;
  const sum = [...id.slice(0, 12)].reduce((s, d, i) => s + Number(d) * (13 - i), 0);
  return (11 - (sum % 11)) % 10 === Number(id[12]);
}

export const maskIdCard = (id?: string) => (id && id.length === 13 ? `${id[0]}-xxxx-xxxxx-${id.slice(10, 12)}-${id[12]}` : "–");
export const formatIdCard = (id?: string) => (id && id.length === 13 ? `${id[0]}-${id.slice(1, 5)}-${id.slice(5, 10)}-${id.slice(10, 12)}-${id[12]}` : "–");
export const maskAccount = (bank?: string, account?: string) => (account ? `${bank ?? ""} xxx-x-x${account.slice(-4)}-x`.trim() : "–");
