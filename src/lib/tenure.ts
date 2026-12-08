/** Years / months / days between two ISO dates. */
export function tenure(from: string, to: string) {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  let years = y2 - y1;
  let months = m2 - m1;
  let days = d2 - d1;
  if (days < 0) {
    months -= 1;
    days += new Date(y2, m2 - 1, 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return { years, months, days };
}

export const tenureText = (t: ReturnType<typeof tenure>) =>
  [t.years && `${t.years} ปี`, t.months && `${t.months} เดือน`, t.days && `${t.days} วัน`].filter(Boolean).join(" ") || "0 วัน";
