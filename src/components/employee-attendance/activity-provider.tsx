"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { EmployeeActivity } from "@/lib/employee-activity-types";

type ActivityContext = {
  activity: EmployeeActivity | undefined;
  loadError: boolean;
  setActivity: (data: EmployeeActivity) => void;
};

const Context = createContext<ActivityContext | null>(null);

export async function employeeRequest<T>(body: object): Promise<T> {
  const response = await fetch("/api/employee", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "ทำรายการไม่สำเร็จ กรุณาลองอีกครั้ง");
  return result as T;
}

export function EmployeeActivityProvider({ children }: { children: ReactNode }) {
  const [activity, setActivity] = useState<EmployeeActivity>();
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadActivity() {
      try {
        const response = await fetch("/api/employee", { signal: controller.signal });
        if (!response.ok) throw new Error();
        setActivity(await response.json());
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      }
    }

    void loadActivity();
    return () => controller.abort();
  }, []);

  return <Context.Provider value={{ activity, loadError, setActivity }}>{children}</Context.Provider>;
}

export function useEmployeeActivity() {
  const value = useContext(Context);
  if (!value) throw new Error("EmployeeActivityProvider is required");
  return value;
}
