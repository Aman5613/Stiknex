import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Search,
  ShieldCheck,
  ShieldAlert,
  XCircle,
  Loader2,
} from "lucide-react";
import CertificateTemplate from "./CertificateTemplate.jsx";

const VerifyCertificate = () => {
  const { code: urlCode } = useParams();
  const navigate = useNavigate();

  const [prevUrlCode, setPrevUrlCode] = useState(urlCode);
  const [inputCode, setInputCode] = useState(urlCode || "");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  if (urlCode !== prevUrlCode) {
    setPrevUrlCode(urlCode);
    setInputCode((urlCode || "").toUpperCase());
    if (!urlCode) {
      setResult(null);
      setErrorMsg("");
    }
  }

  const verifyCode = useCallback(async (rawCode) => {
    const cleanCode = String(rawCode || "").trim().toUpperCase();
    if (!cleanCode) return;

    await Promise.resolve();
    setLoading(true);
    setErrorMsg("");
    setResult(null);

    try {
      const res = await fetch(
        `/api/certificates?action=verify&code=${encodeURIComponent(cleanCode)}`
      );
      const data = await res.json();

      if (res.status === 404 || data?.status === "not_found") {
        setResult({ valid: false, status: "not_found", message: data?.message || "Certificate not found." });
        return;
      }

      if (!res.ok && !data?.certificate) {
        setErrorMsg(data?.message || "Unable to verify certificate right now.");
        return;
      }

      setResult(data);
    } catch {
      setErrorMsg("Network error while verifying certificate. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!urlCode) return;
    let active = true;
    const run = async () => {
      if (active) await verifyCode(urlCode.trim().toUpperCase());
    };
    run();
    return () => {
      active = false;
    };
  }, [urlCode, verifyCode]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = inputCode.trim().toUpperCase();
    if (!clean) return;
    if (clean === (urlCode || "").toUpperCase()) {
      verifyCode(clean);
    } else {
      navigate(`/certificates/verify/${encodeURIComponent(clean)}`);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Search / Code Lookup Box */}
      <div className="cert-no-print mx-auto max-w-2xl rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 sm:p-8">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Official Verification
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Verify a Certificate
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Enter the unique certificate code (e.g. <span className="font-mono font-medium">STKX-2026-A1B2C3D4</span>) or scan the QR code on the certificate.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value.toUpperCase())}
              placeholder="Enter unique code (STKX-2026-...)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 font-mono text-sm uppercase outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:focus:bg-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !inputCode.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            Verify
          </button>
        </form>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="mt-10 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          <span>Checking certificate authenticity...</span>
        </div>
      )}

      {/* Error State */}
      {!loading && errorMsg && (
        <div className="mx-auto mt-8 max-w-2xl rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Verification Result */}
      {!loading && result && (
        <div className="mt-8 space-y-6">
          {result.status === "not_found" && (
            <div className="mx-auto flex max-w-2xl items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200">
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              <div>
                <h2 className="font-semibold">Certificate Not Found</h2>
                <p className="mt-1 text-sm opacity-90">
                  No issued certificate matches code{" "}
                  <span className="font-mono font-bold">{urlCode}</span>. Please double-check the code and try again.
                </p>
              </div>
            </div>
          )}

          {result.status === "active" && (
            <div className="cert-no-print mx-auto flex max-w-3xl items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200">
              <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div className="text-sm">
                <span className="font-semibold">Valid Certificate:</span> This credential was officially issued by{" "}
                <span className="font-semibold">{result.certificate?.issuedBy || "Stiknex Admin"}</span> and is currently active.
              </div>
            </div>
          )}

          {result.status === "revoked" && (
            <div className="cert-no-print mx-auto flex max-w-3xl items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              <div className="text-sm">
                <p className="font-semibold">Certificate Revoked</p>
                <p className="mt-0.5 opacity-90">
                  This certificate is no longer valid.
                  {result.certificate?.revokedReason
                    ? ` Reason: ${result.certificate.revokedReason}`
                    : ""}
                </p>
              </div>
            </div>
          )}

          {result.certificate && <CertificateTemplate certificate={result.certificate} />}
        </div>
      )}
    </div>
  );
};

export default VerifyCertificate;
