import { useEffect, useState, useCallback } from "react";
import {
  Award,
  Plus,
  Search,
  Copy,
  Check,
  Eye,
  Ban,
  RotateCcw,
  Lock,
  Loader2,
  X,
} from "lucide-react";
import CertificateTemplate from "./CertificateTemplate.jsx";

const ADMIN_PASSCODE = "123456";
const UNLOCK_STORAGE_KEY = "stkx_cert_admin_unlocked";

const AdminCertificates = () => {
  const [unlocked, setUnlocked] = useState(
    () => sessionStorage.getItem(UNLOCK_STORAGE_KEY) === "1"
  );
  const [passInput, setPassInput] = useState("");
  const [passError, setPassError] = useState("");

  // Issue form state
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [courseOrTitle, setCourseOrTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [issuing, setIssuing] = useState(false);
  const [formError, setFormError] = useState("");

  // List & filter state
  const [certificates, setCertificates] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loadingList, setLoadingList] = useState(false);

  // Preview & copy feedback
  const [previewCert, setPreviewCert] = useState(null);
  const [copiedCode, setCopiedCode] = useState("");
  const [actionBusyCode, setActionBusyCode] = useState("");

  const fetchCertificates = useCallback(async () => {
    if (!unlocked) return;
    await Promise.resolve();
    setLoadingList(true);
    try {
      const params = new URLSearchParams({ action: "list", limit: "50" });
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "all") params.set("status", statusFilter);

      const res = await fetch(`/api/certificates?${params.toString()}`);
      const data = await res.json();
      if (data?.success) {
        setCertificates(data.certificates || []);
        setTotal(data.total || 0);
      }
    } catch {
      // Keep existing list on transient failure
    } finally {
      setLoadingList(false);
    }
  }, [unlocked, search, statusFilter]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (active) await fetchCertificates();
    };
    load();
    return () => {
      active = false;
    };
  }, [fetchCertificates]);

  const handleIssue = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!recipientName.trim() || !courseOrTitle.trim()) {
      setFormError("Recipient name and course/title are required.");
      return;
    }

    setIssuing(true);
    try {
      const res = await fetch("/api/certificates?action=issue", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          recipientName: recipientName.trim(),
          recipientEmail: recipientEmail.trim(),
          courseOrTitle: courseOrTitle.trim(),
          description: description.trim(),
          startDate: startDate || null,
          endDate: endDate || null,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.success) {
        setFormError(data?.message || "Failed to issue certificate.");
        return;
      }

      setRecipientName("");
      setRecipientEmail("");
      setCourseOrTitle("");
      setDescription("");
      setStartDate("");
      setEndDate("");
      setPreviewCert(data.certificate);
      fetchCertificates();
    } catch {
      setFormError("Network error while issuing certificate.");
    } finally {
      setIssuing(false);
    }
  };

  const handleToggleStatus = async (cert) => {
    const isRevoked = cert.status === "revoked";
    const action = isRevoked ? "restore" : "revoke";
    let reason = "";

    if (!isRevoked) {
      reason = window.prompt("Optional revocation reason:", "") ?? "";
    }

    setActionBusyCode(cert.certificateCode);
    try {
      const res = await fetch(`/api/certificates?action=${action}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code: cert.certificateCode, reason }),
      });

      const data = await res.json();
      if (data?.success && data.certificate) {
        setCertificates((prev) =>
          prev.map((c) =>
            c.certificateCode === cert.certificateCode ? data.certificate : c
          )
        );
        if (previewCert?.certificateCode === cert.certificateCode) {
          setPreviewCert(data.certificate);
        }
      }
    } finally {
      setActionBusyCode("");
    }
  };

  const handleCopyVerifyLink = async (code) => {
    const url = `${window.location.origin}/certificates/verify/${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(""), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleUnlock = (e) => {
    e.preventDefault();
    if (passInput === ADMIN_PASSCODE) {
      sessionStorage.setItem(UNLOCK_STORAGE_KEY, "1");
      setUnlocked(true);
      setPassError("");
      setPassInput("");
    } else {
      setPassError("Incorrect password.");
    }
  };

  if (!unlocked) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-8 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-center text-xl font-bold tracking-tight">
            Admin Access
          </h1>
          <p className="mt-1 text-center text-xs text-slate-500 dark:text-slate-400">
            Enter password to access certificate management.
          </p>

          <form onSubmit={handleUnlock} className="mt-6 space-y-3">
            <input
              type="password"
              value={passInput}
              onChange={(e) => setPassInput(e.target.value)}
              placeholder="Enter password"
              autoFocus
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950"
            />
            {passError && (
              <p className="text-xs font-medium text-rose-600">{passError}</p>
            )}
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Unlock
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      {/* Issue Form Card */}
      <section className="cert-no-print rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-800">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Award className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-lg font-bold tracking-tight">Issue New Certificate</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Generates a unique verification code and QR code automatically.
            </p>
          </div>
        </div>

        <form onSubmit={handleIssue} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Recipient Name *
            </label>
            <input
              type="text"
              required
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="e.g. Aman Kumar"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Recipient Email (Optional)
            </label>
            <input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="aman@example.com"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Internship Role / Position *
            </label>
            <input
              type="text"
              required
              value={courseOrTitle}
              onChange={(e) => setCourseOrTitle(e.target.value)}
              placeholder="e.g. Software Development Engineer Intern (SDE Intern)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Start Date (Optional)
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              End Date (Optional)
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Internship Work / Project Summary (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. During the internship, they worked on web development, API integration, and UI improvements..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {formError && (
            <p className="text-xs font-medium text-rose-600 sm:col-span-2">{formError}</p>
          )}

          <div className="flex justify-end sm:col-span-2">
            <button
              type="submit"
              disabled={issuing}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {issuing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Issue Certificate
            </button>
          </div>
        </form>
      </section>

      {/* Live Preview Panel */}
      {previewCert && (
        <section className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20 sm:p-6">
          <div className="cert-no-print flex items-center justify-between">
            <h2 className="text-sm font-bold text-indigo-900 dark:text-indigo-200">
              Certificate Preview — {previewCert.certificateCode}
            </h2>
            <button
              type="button"
              onClick={() => setPreviewCert(null)}
              className="rounded-lg p-1 text-slate-500 hover:bg-white dark:hover:bg-slate-800"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <CertificateTemplate certificate={previewCert} />
        </section>
      )}

      {/* Issued Certificates Table */}
      <section className="cert-no-print rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold">Issued Certificates ({total})</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Search, preview, copy QR verification link, or revoke any certificate.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, code, title..."
                className="rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="revoked">Revoked</option>
            </select>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          {loadingList ? (
            <div className="flex items-center justify-center py-10 text-xs text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading certificates...
            </div>
          ) : certificates.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No certificates found.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2.5 pr-4 font-semibold">Unique Code</th>
                  <th className="py-2.5 pr-4 font-semibold">Recipient</th>
                  <th className="py-2.5 pr-4 font-semibold">Course / Title</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {certificates.map((cert) => {
                  const isRevoked = cert.status === "revoked";
                  const isBusy = actionBusyCode === cert.certificateCode;
                  const handleUnlock = (e) => {
    e.preventDefault();
    if (passInput === ADMIN_PASSCODE) {
      sessionStorage.setItem(UNLOCK_STORAGE_KEY, "1");
      setUnlocked(true);
      setPassError("");
      setPassInput("");
    } else {
      setPassError("Incorrect password.");
    }
  };

  if (!unlocked) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-8 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-center text-xl font-bold tracking-tight">
            Admin Access
          </h1>
          <p className="mt-1 text-center text-xs text-slate-500 dark:text-slate-400">
            Enter password to access certificate management.
          </p>

          <form onSubmit={handleUnlock} className="mt-6 space-y-3">
            <input
              type="password"
              value={passInput}
              onChange={(e) => setPassInput(e.target.value)}
              placeholder="Enter password"
              autoFocus
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950"
            />
            {passError && (
              <p className="text-xs font-medium text-rose-600">{passError}</p>
            )}
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Unlock
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
                    <tr key={cert._id || cert.certificateCode} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 pr-4 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {cert.certificateCode}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {cert.recipientName}
                        </div>
                        {cert.recipientEmail && (
                          <div className="text-[11px] text-slate-500">{cert.recipientEmail}</div>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-slate-700 dark:text-slate-300">
                        {cert.courseOrTitle}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isRevoked
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          }`}
                        >
                          {isRevoked ? "Revoked" : "Active"}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewCert(cert)}
                            title="Preview & Print"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyVerifyLink(cert.certificateCode)}
                            title="Copy Verify Link"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            {copiedCode === cert.certificateCode ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleStatus(cert)}
                            title={isRevoked ? "Restore Certificate" : "Revoke Certificate"}
                            className={`rounded-lg border p-1.5 transition disabled:opacity-50 ${
                              isRevoked
                                ? "border-emerald-200 text-emerald-600 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-400"
                                : "border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
                            }`}
                          >
                            {isRevoked ? (
                              <RotateCcw className="h-3.5 w-3.5" />
                            ) : (
                              <Ban className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
};

export default AdminCertificates;
