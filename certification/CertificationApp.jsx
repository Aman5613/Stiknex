import { Suspense, lazy } from "react";
import { Routes, Route, Navigate, Link, useLocation } from "react-router-dom";
import { ShieldCheck, Award, ArrowLeft } from "lucide-react";
import "./certification.css";

const VerifyCertificate = lazy(() => import("./VerifyCertificate.jsx"));
const AdminCertificates = lazy(() => import("./AdminCertificates.jsx"));

const CertificationHeader = () => {
  const location = useLocation();
  const isAdminView = location.pathname.startsWith("/certificates/admin");

  return (
    <header className="cert-no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/80">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Stiknex
          </Link>
          <Link to="/certificates" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Award className="h-4 w-4" />
            </span>
            <span>Stiknex Certificates</span>
          </Link>
        </div>

        <nav className="flex items-center gap-2">
          <Link
            to="/certificates"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              !isAdminView
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Verify
          </Link>
          <Link
            to="/certificates/admin"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              isAdminView
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            Admin Issue
          </Link>
        </nav>
      </div>
    </header>
  );
};

const CertificationApp = () => {
  return (
    <div className="cert-shell">
      <CertificationHeader />
      <main className="pb-16">
        <Suspense
          fallback={
            <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">
              Loading certificates...
            </div>
          }
        >
          <Routes>
            <Route index element={<VerifyCertificate />} />
            <Route path="verify" element={<VerifyCertificate />} />
            <Route path="verify/:code" element={<VerifyCertificate />} />
            <Route path="admin" element={<AdminCertificates />} />
            <Route path="*" element={<Navigate to="/certificates" replace />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
};

export default CertificationApp;
