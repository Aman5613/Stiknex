import React from "react";

const CONNECTED_PLATFORMS = [
  {
    name: "GitHub",
    domain: "github.com",
    url: "https://github.com/vishalmall8419",
    label: "Open Source on",
    badgeStyle: { backgroundColor: "#0d1117", borderColor: "#30363d", color: "#f0f6fc" },
    subColor: "#8b949e",
  },
  {
    name: "Crunchbase",
    domain: "crunchbase.com",
    url: "https://www.crunchbase.com/organization/stiknex",
    label: "Verified on",
    badgeStyle: { backgroundColor: "#022b49", borderColor: "#146aff", color: "#ffffff" },
    subColor: "#93c5fd",
  },
  {
    name: "Indie Hackers",
    domain: "indiehackers.com",
    url: "https://www.indiehackers.com/stiknex",
    label: "Featured on",
    badgeStyle: { backgroundColor: "#0e2439", borderColor: "#3b82f6", color: "#ffffff" },
    subColor: "#93c5fd",
  },
  {
    name: "Peerlist",
    domain: "peerlist.io",
    url: "https://peerlist.io/stiknex",
    label: "Listed on",
    badgeStyle: { backgroundColor: "#08291b", borderColor: "#00aa45", color: "#ffffff" },
    subColor: "#86efac",
  },
  {
    name: "Hashnode",
    domain: "hashnode.com",
    url: "https://hashnode.com/@stiknex",
    label: "Published on",
    badgeStyle: { backgroundColor: "#0f172a", borderColor: "#2962ff", color: "#ffffff" },
    subColor: "#93c5fd",
  },
  {
    name: "GitHub Pages",
    domain: "pages.github.com",
    url: "https://vishalmall8419.github.io/stiknex-showcase/",
    label: "Hosted on",
    badgeStyle: { backgroundColor: "#111827", borderColor: "#38bdf8", color: "#f8fafc" },
    subColor: "#7dd3fc",
  },
  {
    name: "Carrd",
    domain: "carrd.co",
    url: "https://stiknex.carrd.co",
    label: "Showcase on",
    badgeStyle: { backgroundColor: "#1e1b2e", borderColor: "#a78bfa", color: "#ffffff" },
    subColor: "#ddd6fe",
  },
  {
    name: "Blogger",
    domain: "blogger.com",
    url: "https://thevishal12.blogspot.com/2026/12/stiknex-instant-browser-workspace-for.html",
    label: "Featured on",
    badgeStyle: { backgroundColor: "#2c1408", borderColor: "#ff5722", color: "#ffffff" },
    subColor: "#fdba74",
  },
  {
    name: "WordPress",
    domain: "wordpress.com",
    url: "https://stiknex5.wordpress.com/2026/12/02/meet-stiknex-free-browser-sticky-notes-whiteboard-and-everyday-tools/",
    label: "Published on",
    badgeStyle: { backgroundColor: "#0c2233", borderColor: "#21759b", color: "#ffffff" },
    subColor: "#7dd3fc",
  },
  {
    name: "Linktree",
    domain: "linktr.ee",
    url: "https://linktr.ee/stiknex",
    label: "Connected on",
    badgeStyle: { backgroundColor: "#0a2914", borderColor: "#43e660", color: "#ffffff" },
    subColor: "#86efac",
  },
  {
    name: "own.page",
    domain: "own.page",
    url: "https://own.page/stiknex",
    label: "Listed on",
    badgeStyle: { backgroundColor: "#1e1b4b", borderColor: "#6366f1", color: "#ffffff" },
    subColor: "#c7d2fe",
  },
  {
    name: "Kasbu",
    domain: "kasbu.bio",
    url: "https://kasbu.bio/stiknex",
    label: "Profile on",
    badgeStyle: { backgroundColor: "#2a1226", borderColor: "#ec4899", color: "#ffffff" },
    subColor: "#f9a8d4",
  },
  {
    name: "Tumblr",
    domain: "tumblr.com",
    url: "https://www.tumblr.com/mrvishalmall/834850843664777216/stiknex-free-online-sticky-notes-notepad-200",
    label: "Shared on",
    badgeStyle: { backgroundColor: "#0b1c2e", borderColor: "#60a5fa", color: "#ffffff" },
    subColor: "#bfdbfe",
  },
  {
    name: "Flipboard",
    domain: "flipboard.com",
    url: "https://flipboard.com/@mrvishalmall/productivity-browser-tools-4bghhqvoy",
    label: "Curated on",
    badgeStyle: { backgroundColor: "#2c0b0e", borderColor: "#e12828", color: "#ffffff" },
    subColor: "#fca5a5",
  },
  {
    name: "Pinterest",
    domain: "pinterest.com",
    url: "https://in.pinterest.com/pin/906560600047584463/",
    label: "Pinned on",
    badgeStyle: { backgroundColor: "#2e0910", borderColor: "#e60023", color: "#ffffff" },
    subColor: "#fda4af",
  },
  {
    name: "Pearltrees",
    domain: "pearltrees.com",
    url: "https://www.pearltrees.com/stiknexapp",
    label: "Collected on",
    badgeStyle: { backgroundColor: "#0e2638", borderColor: "#38bdf8", color: "#ffffff" },
    subColor: "#bae6fd",
  },
];

/**
 * Infinite-scrolling "Featured On" badge marquee placed above the footer.
 * Includes StartupBase & LaunchBuff launch badges plus all verified live profiles.
 */
const ConnectedPlatformsStrip = ({ darkMode = false }) => {
  const renderTrack = (isClone = false) => (
    <ul
      className="flex items-center gap-2.5 pr-2.5 sm:gap-3.5 sm:pr-3.5 lg:gap-4 lg:pr-4 list-none m-0 p-0"
      aria-hidden={isClone ? "true" : undefined}
    >
      <li className="shrink-0">
        <a
          href="https://startupbase.io/products/stiknex?utm_source=startupbase&utm_medium=badge&utm_campaign=launch-badge-light"
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={isClone ? -1 : undefined}
          className="inline-flex items-center transition-all duration-300 ease-out hover:-translate-y-0.5 hover:opacity-95"
        >
          <img
            src="https://statics.startupbase.io/site/badges/launched-on-sb.svg"
            alt="Launched on StartupBase"
            height="55"
            loading="lazy"
            decoding="async"
            className="h-[44px] sm:h-[50px] lg:h-[55px] w-auto"
          />
        </a>
      </li>

      <li className="shrink-0">
        <a
          href="https://launchbuff.com/products/stiknex-nwzlsk"
          target="_blank"
          rel="noopener noreferrer"
          title="Featured on LaunchBuff"
          tabIndex={isClone ? -1 : undefined}
          className="inline-flex items-center transition-all duration-300 ease-out hover:-translate-y-0.5 hover:opacity-95"
        >
          <img
            src="https://launchbuff.com/badge-featured-dark.svg"
            alt="Featured on LaunchBuff"
            width="256"
            height="80"
            loading="lazy"
            decoding="async"
            className="h-[44px] sm:h-[50px] lg:h-[55px] w-auto"
          />
        </a>
      </li>

      {CONNECTED_PLATFORMS.map((item) => (
        <li key={`${isClone ? "clone-" : ""}${item.name}`} className="shrink-0">
          <a
            href={item.url}
            target="_blank"
            rel="me noopener noreferrer"
            tabIndex={isClone ? -1 : undefined}
            title={`${item.label} ${item.name}`}
            style={item.badgeStyle}
            className="inline-flex items-center gap-2 sm:gap-2.5 lg:gap-3 px-3 sm:px-3.5 lg:px-4 h-[44px] sm:h-[50px] lg:h-[55px] rounded-lg sm:rounded-xl border transition-all duration-300 ease-out shadow-sm hover:-translate-y-0.5 hover:shadow-md"
          >
            <span className="w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8 rounded-md sm:rounded-lg bg-white/95 flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
              <img
                src={`https://www.google.com/s2/favicons?domain=${item.domain}&sz=64`}
                alt=""
                width="20"
                height="20"
                loading="lazy"
                decoding="async"
                className="w-4 h-4 sm:w-4.5 sm:h-4.5 lg:w-5 lg:h-5 object-contain"
              />
            </span>
            <span className="flex flex-col leading-tight text-left">
              <span
                className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider whitespace-nowrap"
                style={{ color: item.subColor }}
              >
                {item.label}
              </span>
              <span className="text-xs sm:text-sm font-extrabold tracking-tight whitespace-nowrap">
                {item.name}
              </span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <section
      aria-label="Featured On"
      className={`border-t py-6 sm:py-8 lg:py-10 transition-colors overflow-hidden ${
        darkMode ? "bg-slate-950/90 border-slate-800/80" : "bg-[#FAF6F1]/70 border-[#EADFD5]"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-4 sm:mb-5 text-center">
        <h2
          className={`text-[11px] sm:text-xs font-extrabold uppercase tracking-widest ${
            darkMode ? "text-teal-400" : "text-[#134E5E]"
          }`}
        >
          Featured On
        </h2>
      </div>

      <div className="stiknex-marquee-wrap relative w-full max-w-[1600px] mx-auto overflow-hidden">
        <div className="stiknex-marquee-track py-1">
          {renderTrack(false)}
          {renderTrack(true)}
        </div>
      </div>
    </section>
  );
};

export default ConnectedPlatformsStrip;
