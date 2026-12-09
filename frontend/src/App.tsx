import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, NavLink, Route, Routes } from "react-router-dom";
import { ContactsIcon, DashboardIcon, DealsIcon, OrganizationsIcon, PipelineIcon } from "./components/Icons";
import { ThemeToggle } from "./components/ThemeToggle";
import { ToastProvider } from "./components/Toast";
import { ContactPage } from "./pages/ContactPage";
import { Contacts } from "./pages/Contacts";
import { Dashboard } from "./pages/Dashboard";
import { DealPage } from "./pages/DealPage";
import { Deals } from "./pages/Deals";
import { OrganizationPage } from "./pages/OrganizationPage";
import { Organizations } from "./pages/Organizations";
import { Pipeline } from "./pages/Pipeline";
import { NotFound } from "./pages/NotFound";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
});

const NAV = [
  { to: "/", label: "Dashboard", icon: <DashboardIcon />, end: true },
  { to: "/organizations", label: "Organizations", icon: <OrganizationsIcon /> },
  { to: "/contacts", label: "Contacts", icon: <ContactsIcon /> },
  { to: "/deals", label: "Deals", icon: <DealsIcon /> },
  { to: "/pipeline", label: "Pipeline", icon: <PipelineIcon /> },
];

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <div className="shell">
            <nav className="sidebar" aria-label="Main">
              <div className="brand">
                <i /> Accountable
              </div>
              {NAV.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.end}
                  className={({ isActive }) => `nav${isActive ? " active" : ""}`}
                >
                  {n.icon}
                  <span>{n.label}</span>
                </NavLink>
              ))}
              <ThemeToggle />
            </nav>
            <main className="main">
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/organizations" element={<Organizations />} />
                <Route path="/organizations/:id" element={<OrganizationPage />} />
                <Route path="/contacts" element={<Contacts />} />
                <Route path="/contacts/:id" element={<ContactPage />} />
                <Route path="/deals" element={<Deals />} />
                <Route path="/deals/:id" element={<DealPage />} />
                <Route path="/pipeline" element={<Pipeline />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </main>
          </div>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}
