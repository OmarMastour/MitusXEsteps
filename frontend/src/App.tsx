import { lazy, Suspense } from "react";
import { MotionConfig } from "motion/react";
import { NavLink, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { cn } from "@/lib/utils";

// One chunk per page: the charting library only loads on the clinician view.
const Roster = lazy(() => import("@/pages/Roster"));
const IntakeForm = lazy(() => import("@/pages/IntakeForm"));
const ClinicianView = lazy(() => import("@/pages/ClinicianView"));
const SimulationHedi = lazy(() => import("@/pages/SimulationHedi"));

function Layout() {
  const link = ({ isActive }: { isActive: boolean }) =>
    cn("rounded-md px-3 py-2 text-sm font-medium", isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground");
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:shadow">
        Skip to content
      </a>
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground" aria-hidden>Z</span>
            <span className="font-semibold">Zero Family Clinic <span className="font-normal text-muted-foreground">· Nutrition</span></span>
          </div>
          <nav aria-label="Main" className="flex gap-1">
            <NavLink to="/patients" className={link}>Patients</NavLink>
            <NavLink to="/intake" className={link}>Patient form</NavLink>
            <NavLink to="/simulation/hedi" className={link}>Patient journey simulation</NavLink>
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <Suspense fallback={<p className="p-6 text-muted-foreground">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="mx-auto max-w-7xl px-4 pb-8 text-xs text-muted-foreground sm:px-6">
        Fictional data, made for a hiring exercise. Suggestions only, not a diagnosis.
      </footer>
    </>
  );
}

export default function App() {
  return (
    // reducedMotion="user": every motion component follows the OS "reduce motion" setting.
    <MotionConfig reducedMotion="user">
    <Routes>
      <Route element={<Layout />}>
        <Route path="/patients" element={<Roster />} />
        <Route path="/intake" element={<IntakeForm />} />
        <Route path="/clinician/:patientId" element={<ClinicianView />} />
        <Route path="/simulation/hedi" element={<SimulationHedi />} />
        <Route path="*" element={<Navigate to="/patients" replace />} />
      </Route>
    </Routes>
    </MotionConfig>
  );
}
