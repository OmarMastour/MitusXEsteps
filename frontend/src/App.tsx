import { lazy, Suspense } from "react";
import { MotionConfig, motion } from "motion/react";
import { NavLink, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ToastProvider } from "@/components/Toaster";

// One chunk per page: the charting library only loads on the clinician view.
const Roster = lazy(() => import("@/pages/Roster"));
const IntakeForm = lazy(() => import("@/pages/IntakeForm"));
const ClinicianView = lazy(() => import("@/pages/ClinicianView"));
const SimulationHedi = lazy(() => import("@/pages/SimulationHedi"));
const Handout = lazy(() => import("@/pages/Handout"));

function Layout() {
  const { pathname } = useLocation();
  const link = ({ isActive }: { isActive: boolean }) =>
    cn("rounded-md px-3 py-2 text-sm font-medium", isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground");
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:shadow">
        Skip to content
      </a>
      <header className="print:hidden sticky top-0 z-30 border-b bg-card/90 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground" aria-hidden>Z</span>
            <span className="font-semibold">Zero Family Clinic <span className="font-normal text-muted-foreground">· Nutrition</span></span>
          </div>
          <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
            <NavLink to="/patients" className={link}>Patients</NavLink>
            <NavLink to="/intake" className={link}>Patient form</NavLink>
            <NavLink to="/simulation/hedi" className={link}>Patient journey simulation</NavLink>
            <span className="mx-1 h-6 w-px bg-border" aria-hidden />
            <ThemeToggle />
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <Suspense fallback={<p className="p-6 text-muted-foreground">Loading…</p>}>
          {/* Page transition: a short fade-up on each route (off under reduced motion via MotionConfig). */}
          <motion.div key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}>
            <Outlet />
          </motion.div>
        </Suspense>
      </main>
      <footer className="print:hidden mx-auto max-w-7xl px-4 pb-8 text-xs text-muted-foreground sm:px-6">
        Fictional data, made for a hiring exercise. Suggestions only, not a diagnosis.
      </footer>
    </>
  );
}

export default function App() {
  return (
    // reducedMotion="user": every motion component follows the OS "reduce motion" setting.
    <MotionConfig reducedMotion="user">
    <ToastProvider>
    <Routes>
      <Route element={<Layout />}>
        <Route path="/patients" element={<Roster />} />
        <Route path="/intake" element={<IntakeForm />} />
        <Route path="/clinician/:patientId" element={<ClinicianView />} />
        <Route path="/simulation/hedi" element={<SimulationHedi />} />
        <Route path="/handout/:patientId" element={<Handout />} />
        <Route path="*" element={<Navigate to="/patients" replace />} />
      </Route>
    </Routes>
    </ToastProvider>
    </MotionConfig>
  );
}
