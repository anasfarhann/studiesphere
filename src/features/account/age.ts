/** Today's date (YYYY-MM-DD) in Asia/Kuala_Lumpur, whatever zone the server runs in. */
export function todayInKL(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kuala_Lumpur",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * True when the 18th birthday is after `today`. A 29 Feb birthday is reached on
 * 1 March in non-leap years. Compares YYYY-MM-DD strings only.
 */
export function isUnder18(birthDate: string, today: string = todayInKL()): boolean {
  const year = Number(birthDate.slice(0, 4)) + 18;
  const monthDay = birthDate.slice(5, 10);
  const adultMonthDay = monthDay === "02-29" && !isLeap(year) ? "03-01" : monthDay;
  const adultDate = `${String(year).padStart(4, "0")}-${adultMonthDay}`;
  return today < adultDate;
}
