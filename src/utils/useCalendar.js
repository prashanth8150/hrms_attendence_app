import { useCallback, useState } from "react";
import client from "../api/client";

// Loads one person's month from a calendar endpoint and handles month navigation.
// Shared by "My History" (own calendar) and a manager's view of a team member.
export default function useCalendar(url) {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await client.get(url, { params: { month, year } });
      setData(res.data);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not load the calendar.");
    } finally {
      setLoading(false);
    }
  }, [url, month, year]);

  const shift = (delta) => {
    let m = month + delta, y = year;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }
    setMonth(m); setYear(y);
  };
  const isFutureMonth = year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);

  return { month, year, data, loading, error, load, shift, isFutureMonth, setMonthYear: (m, y) => { setMonth(m); setYear(y); } };
}
