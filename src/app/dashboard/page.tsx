import { Suspense } from "react";
import DashboardClient from "../dashboard-client";

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center text-gray-400">
          Loading…
        </div>
      }
    >
      <DashboardClient />
    </Suspense>
  );
}
