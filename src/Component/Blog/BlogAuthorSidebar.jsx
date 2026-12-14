import React from 'react';
import { Link } from 'react-router-dom';
import { ListOrdered } from 'lucide-react';

/**
 * Reusable right-sidebar for BlogDetail featuring the author profile card
 * and an interactive Table of Contents.
 */
const BlogAuthorSidebar = ({
  authorName = 'Vishal Mall',
  authorRole = 'Founder & Editor · Stiknex',
  authorBio = 'Building fast, privacy-first browser tools and writing practical engineering, typing, and productivity guides.',
  authorImage = '/creator.jpg',
  tableOfContents = [],
}) => {
  return (
    <aside className="space-y-6 lg:sticky lg:top-24" aria-label="Author and article navigation">
      {/* Author Card (matching reference layout) */}
      <div className="bg-white/95 dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 sm:p-8 text-center">
        <div className="w-24 h-24 sm:w-28 sm:h-28 mx-auto mb-5 rounded-full overflow-hidden ring-4 ring-slate-100 dark:ring-slate-800 shadow-sm bg-slate-100 dark:bg-slate-800">
          <img
            src={authorImage}
            alt={`${authorName} profile`}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        </div>

        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {authorName}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          {authorRole}
        </p>

        <hr className="border-slate-200/80 dark:border-slate-800 my-5" />

        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {authorBio}
        </p>

        <div className="mt-6 flex items-center justify-center gap-5 text-xs font-bold text-slate-800 dark:text-slate-200">
          <a
            href="https://vishalmall.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
          >
            Portfolio
          </a>
          <Link
            to="/about"
            className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
          >
            About
          </Link>
          <Link
            to="/tools"
            className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
          >
            All Tools
          </Link>
        </div>
      </div>

      {/* Table of Contents Card */}
      {tableOfContents.length > 0 && (
        <nav
          aria-label="Table of contents"
          className="bg-white/95 dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-6"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white pb-3 mb-3 border-b border-slate-200/80 dark:border-slate-800">
            <ListOrdered size={16} className="text-indigo-500 shrink-0" />
            <span>On This Page</span>
          </div>
          <ul className="space-y-2 max-h-[45vh] overflow-y-auto pr-1 text-xs sm:text-sm">
            {tableOfContents.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="block py-1 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors leading-snug"
                >
                  {item.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </aside>
  );
};

export default BlogAuthorSidebar;
