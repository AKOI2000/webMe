import "server-only";

/**
 * Timezone choices for the website form: every IANA zone the runtime knows,
 * labelled with its current UTC offset, sorted by offset then name.
 * @returns {{ value: string, label: string }[]}
 */
export function timezoneOptions(now = new Date()) {
  const zones = new Set(Intl.supportedValuesOf("timeZone"));
  zones.add("UTC");

  return [...zones]
    .map((zone) => {
      const offset = offsetMinutes(zone, now);
      return { value: zone, offset, label: `${zone.replaceAll("_", " ")} (${formatOffset(offset)})` };
    })
    .sort((a, b) => a.offset - b.offset || a.value.localeCompare(b.value))
    .map(({ value, label }) => ({ value, label }));
}

function offsetMinutes(timeZone, date) {
  const part = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName")?.value; // "GMT+01:00" or "GMT"
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(part ?? "");
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

function formatOffset(minutes) {
  if (minutes === 0) return "UTC";
  const sign = minutes < 0 ? "−" : "+";
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `UTC${sign}${h}${m ? `:${String(m).padStart(2, "0")}` : ""}`;
}
