import { ReactNode } from "react";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col h-full w-full bg-ios-system relative overflow-hidden">
      <div className="flex-1 w-full relative">
        {children}
      </div>
    </div>
  );
}

