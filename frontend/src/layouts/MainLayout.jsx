import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Database,
  CloudRain,
  Waves,
  ChartNoAxesCombined,
  Lightbulb,
  ChartColumn,
  FlaskConical,
  Target,
  Menu,
  X,
} from "lucide-react";

const experimentNavigation = [
  {
    number: "01",
    name: "Multi-Horizon Forecasting",
    path: "/experiments/forecasting",
    icon: CloudRain,
  },
  {
    number: "02",
    name: "LOFO Evaluation",
    path: "/experiments/lofo",
    icon: Target,
  },
  {
    number: "03",
    name: "Event Difficulty Analysis",
    path: "/experiments/event-difficulty",
    icon: ChartNoAxesCombined,
  },
  {
    number: "04",
    name: "Difficulty Classification",
    path: "/experiments/difficulty-classification",
    icon: FlaskConical,
  },
  {
    number: "05",
    name: "Model Explainability",
    path: "/experiments/explainability",
    icon: Lightbulb,
  },
];

const projectNavigation = [
  {
    name: "Dashboard",
    path: "/",
    icon: LayoutDashboard,
  },
  {
    name: "Historical Data",
    path: "/historical-data",
    icon: Database,
  },
  {
    name: "Model Performance",
    path: "/performance",
    icon: ChartColumn,
  },
];

function MainLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const navigationLinkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
      isActive
        ? "bg-cyan-400/10 font-semibold text-white"
        : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
    }`;

  function renderNavigation(isMobile = false) {
    return (
      <>
        <div className="mt-7">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Project & Data
          </p>

          <div className="space-y-1">
            {projectNavigation.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === "/"}
                  className={navigationLinkClass}
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        size={17}
                        aria-hidden="true"
                        className={
                          isActive ? "text-cyan-300" : "text-slate-500"
                        }
                      />

                      <span>{item.name}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
        <br />
        <div>
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Research Experiments
          </p>

          <div className="space-y-1">
            {experimentNavigation.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={navigationLinkClass}
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`w-6 shrink-0 text-[10px] font-semibold ${
                          isActive ? "text-cyan-300" : "text-slate-600"
                        }`}
                      >
                        {item.number}
                      </span>

                      <Icon
                        size={17}
                        aria-hidden="true"
                        className={
                          isActive ? "text-cyan-300" : "text-slate-500"
                        }
                      />

                      <span className="min-w-0">{item.name}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="min-h-screen bg-transparent text-slate-200">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[285px] border-r border-white/10 bg-white/[0.035] backdrop-blur-2xl md:block">
        <div className="flex h-full flex-col overflow-y-auto p-5">
          <div className="border-b border-white/10 pb-5">
            <h1 className="text-xl font-bold text-white">🌊 FloodWatch</h1>

            <p className="mt-1 text-xs text-slate-500">
              Flood Forecasting & Decision Support
            </p>

            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/[0.06] px-3 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" />
              <span className="text-[10px] font-medium text-cyan-200">
                White Volta River Basin
              </span>
            </div>
          </div>

          <nav className="flex-1 py-6" aria-label="Main navigation">
            {renderNavigation()}
          </nav>

          <p className="border-t border-white/10 pt-4 text-[10px] leading-5 text-slate-600">
            Five research experiments
            <br />
            FloodWatch Research Project
          </p>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="fixed inset-x-0 top-0 z-50 h-[60px] border-b border-white/10 bg-[#0b1728]/95 backdrop-blur-2xl md:hidden">
        <div className="flex h-full items-center justify-between px-4">
          <span className="text-lg font-bold text-white">🌊 FloodWatch</span>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((previous) => !previous)}
            className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label={
              mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
          >
            {mobileMenuOpen ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>
      </header>

      {/* Mobile navigation */}
      {mobileMenuOpen && (
        <>
          <button
            type="button"
            aria-label="Close navigation menu"
            className="fixed inset-0 z-30 bg-black/50 md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />

          <nav
            id="mobile-navigation"
            className="fixed inset-x-0 top-[60px] z-40 max-h-[calc(100vh-60px)] overflow-y-auto border-b border-white/10 bg-[#0b1728] p-4 shadow-xl md:hidden"
            aria-label="Mobile navigation"
          >
            {renderNavigation(true)}

            <p className="mt-6 border-t border-white/10 px-3 pt-4 text-xs text-slate-500">
              White Volta River Basin
            </p>
          </nav>
        </>
      )}

      {/* Main content */}
      <main className="min-h-screen px-4 py-6 pt-[84px] md:ml-[285px] md:px-8 md:py-8 md:pt-8">
        <Outlet />
      </main>
    </div>
  );
}

export default MainLayout;
