import type { ISODateString } from "@astryxdesign/core/utils";

const dayMonthFormatter = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short" });
const dayWeekFormatter = new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", month: "short" });
const dayFormatter = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short" });

function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number) as [number, number, number];
  return new Date(year, month - 1, day);
}

export function formatDayTime(date: ISODateString, time: string): string {
  const day = dayFormatter.format(parseIsoDate(date));
  return time ? `${day} · ${time}` : day;
}

export function formatRange(start: ISODateString | null, end: ISODateString | null): string {
  if (!start && !end) return "Date da definire";
  if (start && !end) return dayMonthFormatter.format(parseIsoDate(start));
  if (!start && end) return dayMonthFormatter.format(parseIsoDate(end));
  const startDate = parseIsoDate(start ?? "");
  const endDate = parseIsoDate(end ?? "");
  const left = dayMonthFormatter.format(startDate);
  const right = dayMonthFormatter.format(endDate);
  return left === right ? left : `${left}–${right}`;
}

export function formatDayLabel(date: ISODateString): string {
  const label = dayWeekFormatter.format(parseIsoDate(date));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function todayIso(): ISODateString {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  const day = `${now.getDate()}`.padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}` as ISODateString;
}

export function isoToDate(iso: ISODateString): Date {
  return parseIsoDate(iso);
}

export function addDays(iso: ISODateString, days: number): ISODateString {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + days);
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}` as ISODateString;
}

export function durationDays(start: ISODateString | null, end: ISODateString | null): number | null {
  if (!start || !end) return null;
  const ms = parseIsoDate(end).getTime() - parseIsoDate(start).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

export function isPastDay(date: ISODateString, time: string): boolean {
  const when = new Date(`${date}T${time || "00:00"}`);
  return when < new Date();
}

export function isTripInProgress(start: ISODateString | null, end: ISODateString | null): boolean {
  const today = todayIso();
  if (start && today < start) return false;
  if (end && today > end) return false;
  return Boolean(start || end);
}