import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { request } from "./Shell";
import type { Entry, EntryData } from "./records";
import { activityRows, readActivity,type Activity } from "./activity";
type Store = {
  rows: Entry[];
  activities: Activity[];
  refresh: () => Promise<void>;
  loading: boolean;
  error: string;
  retry: () => void;
  write: (gid: string, m: number, d: EntryData, id?: string) => Promise<void>;
  remove: (r: Entry) => Promise<void>;
};
const Context = import.meta.hot?.data.journalContext as ReturnType<typeof createContext<Store|null>>|undefined ?? createContext<Store|null>(null);
if(import.meta.hot)import.meta.hot.data.journalContext=Context;
export function useJournal() {
  return useContext(Context)!;
}
export function JournalProvider({ children }: { children: ReactNode }) {
  const [plain, set] = useState<Entry[]>([]),
    [activities, setActs] = useState<Activity[]>([]),
    [loading, load] = useState(true),
    [error, err] = useState("");
  const serial = useRef(0);
  async function refresh() {
    const n = ++serial.current;
    const [records, acts] = await Promise.all([
      request("/records"),
      request("/activities"),
    ]);
    if (n === serial.current) {
      set(records);
      setActs((acts as Activity[]).map(readActivity));
      err("");
    }
  }
  function retry() {
    load(true);
    const job=refresh(),n=serial.current;
    job.catch(() => {if(n===serial.current)err("기록을 불러오지 못했어요.")})
      .finally(() => {if(n===serial.current)load(false)});
  }
  useEffect(()=>{if(!error)return;window.addEventListener('online',retry);return()=>window.removeEventListener('online',retry)},[error]);
  useEffect(() => {
    retry();
    return () => {
      serial.current++;
    };
  }, []);
  const rows = useMemo(
    () =>
      [...activityRows(activities), ...plain].sort((a, b) =>
        b.data.day.localeCompare(a.data.day),
      ),
    [plain, activities],
  );
  const path = (g: string, m: number, id?: string) =>
    `/${g}/modules/${m}/records${id ? "/" + id : ""}`;
  const store: Store = {
    activities,
    refresh,
    rows,
    loading,
    error,
    retry,
    async write(g, m, data, id) {
      const r = await request(path(g, m, id), {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(data),
      });
      set((a) => (id ? a.map((x) => (x.id === id ? r : x)) : [r, ...a]));
    },
    async remove(r) {
      await request(path(r.gid, r.m, r.id), { method: "DELETE" });
      set((a) => a.filter((x) => x.id !== r.id));
    },
  };
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function Loaded({ children }: { children: ReactNode }) {
  const s = useJournal();
  return s.loading ? (
    <p role="status">기록을 불러오는 중…</p>
  ) : s.error ? (
    <p role="alert">
      {s.error} <button onClick={s.retry}>다시 시도</button>
    </p>
  ) : (
    <>{children}</>
  );
}
