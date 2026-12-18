import { dayOf, dayShift, fresh, type EntryData, type Entry } from "./records";
export type Occ = {
  day: string;
  done: boolean;
  parts: Record<string, EntryData>;
  seen: number[];
};
export type Activity = {
  id: string;
  gid: string;
  title: string;
  start: string;
  days: number[];
  mods: number[];
  rev: number;
  occ: Occ[];
};
export const numberList=(value:unknown):number[]=>Array.isArray(value)?value.filter((v):v is number=>Number.isInteger(v)&&v>=0&&v<=6):[];
// Keep old optional collections usable during mixed-version preview reloads.
export function readActivity(a:Activity):Activity{return {...a,days:numberList(a.days),mods:numberList(a.mods),occ:Array.isArray(a.occ)?a.occ.map(o=>({...o,seen:numberList(o.seen),parts:o.parts??{}})):[]}}
export const onDay = (a: Pick<Activity, "start" | "days">, day: string) =>
  day >= a.start &&
  (a.days.length
    ? a.days.includes(new Date(day + "T12:00").getDay())
    : day === a.start);
export const realDay = (s: unknown): s is string =>
  typeof s === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  dayOf(new Date(s + "T12:00")) === s;
export const modList = (v: unknown): v is number[] =>
  Array.isArray(v) &&
  v.length <= 7 &&
  new Set(v).size === v.length &&
  v.every((n) => Number.isInteger(n) && n >= 0 && n <= 6);
export type Card = {
  id: string;
  name: string;
  gid: string;
  m: number;
  aid: string;
  period: "today" | "week" | "month" | "all";
  view: "list" | "count";
  filter: "all" | "done" | "open" | "next";
  hidden: boolean;
};
export const cardDefaults: Card[] = [
  {
    id: "tasks",
    name: "오늘 할 일",
    gid: "",
    aid: "",
    m: 0,
    period: "today",
    view: "list",
    filter: "open",
    hidden: false,
  },
  {
    id: "next",
    name: "다음 일정",
    gid: "",
    aid: "",
    m: 5,
    period: "all",
    view: "list",
    filter: "next",
    hidden: false,
  },
  {
    id: "recent",
    name: "최근 기록",
    gid: "",
    aid: "",
    m: -1,
    period: "all",
    view: "list",
    filter: "all",
    hidden: false,
  },
];
export function validCards(v: unknown): v is Card[] {
  return (
    Array.isArray(v) &&
    v.length <= 40 &&
    new Set(v.map((c) => c?.id)).size === v.length &&
    v.every(
      (c) =>
        c &&
        ["id", "name", "gid", "aid"].every(
          (k) => typeof c[k] === "string" && c[k].length <= 80,
        ) &&
        c.id &&
        c.name.trim() &&
        Number.isInteger(c.m) &&
        c.m >= -1 &&
        c.m <= 6 &&
        ["today", "week", "month", "all"].includes(c.period) &&
        ["list", "count"].includes(c.view) &&
        ["all", "done", "open", "next"].includes(c.filter) &&
        typeof c.hidden === "boolean",
    )
  );
}
export function activityRows(activities: Activity[]): Entry[] {
  return activities.flatMap((a) =>
    a.occ.flatMap((o) =>
      Array.from(
        new Set([
          ...Object.keys(o.parts).map(Number),
          ...o.seen.filter((m) => m === 0 || (m === 3 && o.done)),
        ]),
      ).map((m) => ({
        id: `${a.id}:${o.day}:${m}`,
        aid: a.id,
        gid: a.gid,
        m,
        data: {
          ...(o.parts[m] || fresh(m, o.day)),
          title: a.title,
          day: o.day,
          done: o.done,
        },
      })),
    ),
  );
}
export function uniqueDays(rows: Entry[]) {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const k = r.aid ? r.aid + ":" + r.data.day : r.id;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
export function range(period: Card["period"], today: string) {
  const d = new Date(today + "T12:00"),
    mon = dayShift(today, -((d.getDay() + 6) % 7));
  return period === "week"
    ? [mon, dayShift(mon, 6)]
    : period === "month"
      ? [
          dayOf(new Date(d.getFullYear(), d.getMonth(), 1)),
          dayOf(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
        ]
      : [today, today];
}
