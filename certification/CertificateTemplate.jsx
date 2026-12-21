import { useState } from "react";
import QRCode from "react-qr-code";
import { Printer, Copy, Check, ShieldAlert, ShieldCheck } from "lucide-react";

function formatDisplayDate(dateInput) {
  if (!dateInput) return "—";
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const CertificateTemplate = ({ certificate, showActions = true }) => {
  const [copied, setCopied] = useState(false);

  if (!certificate) return null;

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://stiknex.site";
  const verifyUrl = `${origin}/certificates/verify/${certificate.certificateCode}`;
  const isRevoked = certificate.status === "revoked";
  const hasPeriod = Boolean(certificate.startDate && certificate.endDate);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div className="space-y-4">
      {showActions && (
        <div className="cert-no-print flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCopyUrl}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? "Verify Link Copied" : "Copy Verify Link"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>
      )}

      {/* Portrait Formal Letterhead Certificate */}
      <div className="cert-paper cert-print-area relative mx-auto max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white px-8 py-10 text-slate-800 sm:px-14 sm:py-12">
        {/* Subtle top accent bar */}
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-500" />

        {/* Revoked watermark */}
        {isRevoked && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            <span className="-rotate-12 rounded-xl border-4 border-rose-500/35 px-8 py-3 text-5xl font-black uppercase tracking-widest text-rose-500/25">
              REVOKED
            </span>
          </div>
        )}

        <div className="relative z-10 space-y-8">
          {/* Letterhead Header */}
          <div className="flex flex-col justify-between gap-6 border-b border-slate-200 pb-6 sm:flex-row sm:items-start">
            <div className="space-y-1 text-xs text-slate-600">
              <p className="text-xl font-extrabold tracking-tight text-slate-900">
                Stik<span className="text-indigo-600">nex</span>
              </p>
              <p className="font-medium text-slate-700">stiknex.site</p>
              <p>All-In-One Digital Productivity &amp; Developer Workspace</p>
              <p className="font-mono text-[11px] text-slate-500">
                Certificate ID: {certificate.certificateCode}
              </p>
            </div>

            <div className="flex flex-col items-start gap-2 sm:items-end">
              <div className="flex items-center gap-2.5">
                <img
                  src="/Stiknex.png"
                  alt="Stiknex"
                  className="h-12 w-12 rounded-xl object-contain"
                />
                <div className="text-left sm:text-right">
                  <p className="text-sm font-bold text-slate-900">Stiknex</p>
                  <p className="text-[11px] font-medium text-teal-600">
                    Empowering Builders
                  </p>
                </div>
              </div>

              <div
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isRevoked
                    ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                    : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                }`}
              >
                {isRevoked ? (
                  <ShieldAlert className="h-3 w-3" />
                ) : (
                  <ShieldCheck className="h-3 w-3" />
                )}
                {isRevoked ? "Revoked" : "Verified Authentic"}
              </div>
            </div>
          </div>

          {/* Centered Title */}
          <div className="text-center">
            <h1 className="text-lg font-bold tracking-wide text-slate-900 uppercase sm:text-xl">
              To Whomsoever It May Concern
            </h1>
            <div className="mx-auto mt-2 h-0.5 w-20 rounded-full bg-indigo-600/70" />
          </div>

          {/* Issue Date */}
          <div className="text-sm font-semibold text-indigo-700">
            Date: {formatDisplayDate(certificate.issuedAt)}
          </div>

          {/* Formal Internship Body */}
          <div className="space-y-4 text-[15px] leading-relaxed text-slate-700">
            <p>
              This is to certify that{" "}
              <strong className="font-bold text-slate-900">
                {certificate.recipientName}
              </strong>{" "}
              has successfully completed an{" "}
              <strong className="font-semibold text-slate-900">internship</strong>{" "}
              with <strong className="font-semibold text-slate-900">Stiknex</strong>{" "}
              as a{" "}
              <strong className="font-semibold text-slate-900">
                {certificate.courseOrTitle}
              </strong>
              {hasPeriod ? (
                <>
                  {" "}
                  during the period from{" "}
                  <strong className="font-semibold text-slate-900">
                    {formatDisplayDate(certificate.startDate)}
                  </strong>{" "}
                  to{" "}
                  <strong className="font-semibold text-slate-900">
                    {formatDisplayDate(certificate.endDate)}
                  </strong>
                </>
              ) : certificate.startDate ? (
                <>
                  {" "}
                  starting{" "}
                  <strong className="font-semibold text-slate-900">
                    {formatDisplayDate(certificate.startDate)}
                  </strong>
                </>
              ) : null}
              .
            </p>

            {certificate.description && <p>{certificate.description}</p>}

            <p>
              Throughout the duration of this internship,{" "}
              <strong className="font-semibold text-slate-900">
                {certificate.recipientName}
              </strong>{" "}
              demonstrated strong responsibility, sincerity, and a proactive
              willingness to learn and deliver on assigned tasks and challenges.
            </p>

            <p>We wish them all the very best in their future career endeavors.</p>
          </div>

          {/* Signature + QR Verification Footer */}
          <div className="flex flex-col justify-between gap-8 border-t border-slate-200 pt-6 sm:flex-row sm:items-end">
            {/* Issuer Signature */}
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-slate-700">With Regards,</p>

              {/* Clean calligraphic SVG signature */}
              <svg
                viewBox="0 0 180 48"
                className="h-11 w-40 text-slate-800"
                fill="none"
                aria-label="Vishal Mall Signature"
              >
                <path
                  d="M8 34 C18 10, 26 10, 30 32 C34 18, 44 16, 48 30 C54 20, 62 18, 66 29 C74 16, 82 26, 92 26 C104 26, 118 22, 134 24 C146 25, 158 21, 170 23"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M14 40 C56 37, 110 35, 162 36"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  opacity="0.55"
                />
              </svg>

              <div className="text-sm leading-snug">
                <p className="font-bold text-slate-900">Vishal Mall</p>
                <p className="text-slate-600">Founder, Stiknex</p>
                <p className="font-semibold text-slate-800">Stiknex</p>
              </div>
            </div>

            {/* QR Verification Block */}
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="rounded-lg bg-white p-1.5 shadow-xs">
                <QRCode value={verifyUrl} size={78} level="M" />
              </div>
              <div className="max-w-[150px] text-[11px] leading-snug text-slate-600">
                <p className="font-semibold text-slate-800">Scan to Verify</p>
                <p className="mt-0.5 break-all font-mono text-[10px] font-semibold text-indigo-700">
                  {certificate.certificateCode}
                </p>
                <p className="mt-1 text-[10px] text-slate-400">stiknex.site/certificates</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CertificateTemplate;
