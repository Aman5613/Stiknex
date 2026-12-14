import React, { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Loader2, Tag, Languages, Sparkles, Zap, BookOpen, Clock, User } from 'lucide-react';
import LazyImage from '../../Component/LazyImage';
import PageSEO from '../../Component/SEO/PageSEO';
import BlogAuthorSidebar from '../../Component/Blog/BlogAuthorSidebar';
import BlogMarkdown from '../../Component/Blog/BlogMarkdown';
import { useAppContext } from '../../context/AppContext';
import { FOUNDER_PROFILE_LINKS } from '../../utils/entitySchema';

const StudioBackground = React.memo(() => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none -z-10 bg-[#f7f5ff] dark:bg-[#080a18] transition-colors duration-300">
    <div className="absolute inset-0 bg-gradient-to-b from-[#ede9fe]/70 via-[#f8f7ff]/80 to-white dark:from-[#0f1129] dark:via-[#090b1a] dark:to-[#060814]"></div>
    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[520px] bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(165,180,252,0.35),rgba(216,180,254,0.2)_40%,transparent_75%)] dark:bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(99,102,241,0.25),rgba(168,85,247,0.15)_40%,transparent_75%)] pointer-events-none"></div>
    <div className="absolute inset-0 bg-[radial-gradient(#c7d2fe_1.2px,transparent_1.2px)] dark:bg-[radial-gradient(#334155_1.2px,transparent_1.2px)] [background-size:26px_26px] opacity-40 dark:opacity-30"></div>
  </div>
));

const BlogDetail = () => {
  const { id } = useParams();
  const { darkMode, toggleDarkMode } = useAppContext();

  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedContent, setTranslatedContent] = useState(null);

  const translateText = async (text) => {
    if (!text.trim()) return '';
    try {
      const res = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=hi&dt=t&q=' + encodeURIComponent(text));
      const data = await res.json();
      return data[0].map(item => item[0]).join('');
    } catch (e) {
      console.error('Translation error:', e);
      return text;
    }
  };

  const handleTranslate = async () => {
    if (translatedContent) {
      setTranslatedContent(null);
      return;
    }
    
    setIsTranslating(true);
    try {
      const tTitle = await translateText(post.title);
      const tDesc = await translateText(post.briefDescription);
      
      const paragraphs = post.fullContent.split('\n');
      const tParagraphs = [];
      
      // Translate in batches to avoid overwhelming the free API
      for (let i = 0; i < paragraphs.length; i++) {
        tParagraphs.push(await translateText(paragraphs[i]));
      }
      
      setTranslatedContent({
        title: tTitle,
        briefDescription: tDesc,
        fullContent: tParagraphs.join('\n')
      });
    } catch (e) {
      console.error(e);
    } finally {
      setIsTranslating(false);
    }
  };

  useEffect(() => {
    fetch(`/api/blogs?slug=${id}`)
      .then(res => {
        if (!res.ok) throw new Error("Failed to load");
        return res.json();
      })
      .then(data => {
        if (data) {
          setPost({
            id: data.slug,
            title: data.title,
            briefDescription: data.excerpt,
            metaTitle: data.metaTitle || data.title,
            metaDescription: data.metaDescription || data.excerpt,
            fullContent: data.content,
            image: data.imageUrl,
            category: data.category || "Productivity",
            keywords: data.keywords
              ? (Array.isArray(data.keywords) ? data.keywords.flatMap(k => String(k).split(',')) : String(data.keywords).split(','))
                  .map(k => k.trim().replace(/^#+/, ''))
                  .filter(Boolean)
              : [],
            wordCount: data.wordCount || (data.content ? data.content.split(/\s+/).length : 0),
            publishedAt: data.publishedAt
          });
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("Error loading blog details:", err);
        setLoading(false);
      });
  }, [id]);

  const activeContent = translatedContent ? translatedContent.fullContent : (post?.fullContent || '');

  const tableOfContents = useMemo(() => {
    if (!activeContent) return [];
    const items = [];
    for (const line of activeContent.split('\n')) {
      const trimmed = line.trim();
      if (trimmed.startsWith('## ')) {
        const rawHeading = trimmed.replace(/^##\s+/, '').replace(/[*_#]/g, '').trim();
        if (/^table of contents/i.test(rawHeading)) continue;
        const idSlug = rawHeading
          .toLowerCase()
          .replace(/^[\d.]+\s*/, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        if (idSlug) items.push({ title: rawHeading, id: idSlug });
      }
    }
    return items;
  }, [activeContent]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Loader2 size={48} className="animate-spin text-indigo-500" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 px-6 text-center">
        <h1 className="text-4xl font-black text-slate-900 dark:text-white mb-4">Article Not Found</h1>
        <p className="text-slate-600 dark:text-slate-400 mb-8 max-w-md">We couldn't find the article you're looking for. It might have been removed or the URL is incorrect.</p>
        <Link to="/blog" className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-full hover:bg-indigo-700 transition-colors">
          Back to Blog
        </Link>
      </div>
    );
  }

  const coverImage = post.image || '';
  const publishedDate = post.publishedAt ? new Date(post.publishedAt) : new Date();
  const badgeDay = String(publishedDate.getDate()).padStart(2, '0');
  const badgeMonth = publishedDate.toLocaleDateString('en-US', { month: 'short' });
  const readingMinutes = Math.ceil((post.wordCount || 3000) / 200);

  return (
    <div className="relative min-h-screen text-slate-900 dark:text-slate-100 selection:bg-indigo-500/30 font-sans pb-16 w-full max-w-full overflow-x-clip">
      <PageSEO title={post.metaTitle || post.title} description={post.metaDescription || post.briefDescription} image={post.image || undefined} path={`/blog/${id}`} type="article" datePublished={post.publishedAt} noIndex={post.noIndex ? "noindex, follow" : false} />
      <StudioBackground />

      {/* Desktop Navigation Pill */}
      <nav className="hidden md:flex fixed top-5 left-1/2 -translate-x-1/2 z-50 px-6 py-2.5 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200/60 dark:border-slate-800/60 rounded-full shadow-lg items-center gap-6">
        <Link to="/" className="flex items-center gap-2 shrink-0 group">
          <img src="/logo.png" alt="Stiknex Logo" className="w-7 h-7 object-contain group-hover:scale-105 transition-transform" />
          <span className="font-black text-lg tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 to-purple-600">Stiknex</span>
        </Link>
        <div className="flex items-center gap-2 shrink-0 text-sm font-medium text-slate-600 dark:text-slate-300">
          <Link to="/sticky-notes" className="px-3 py-1.5 rounded-lg hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap">Sticky Notes</Link>
          <Link to="/online-notebook" className="px-3 py-1.5 rounded-lg hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap">Notepad</Link>
          <Link to="/whiteboard" className="px-3 py-1.5 rounded-lg hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap">Whiteboard</Link>
          <Link to="/tools" className="px-3 py-1.5 rounded-lg hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap">Tools</Link>
          <Link to="/blog" className="px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 font-semibold whitespace-nowrap">Blog</Link>
          <Link to="/about" className="px-3 py-1.5 rounded-lg hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap">About</Link>
        </div>
        <div className="flex items-center gap-2 shrink-0 pl-2 border-l border-slate-200 dark:border-slate-800">
          <button onClick={toggleDarkMode} className="p-2 rounded-full text-slate-600 dark:text-slate-400 hover:text-indigo-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer" title="Toggle Dark Mode">
            {darkMode ? <Sparkles size={16} /> : <Zap size={16} />}
          </button>
        </div>
      </nav>



      <main className="pt-24 sm:pt-28 md:pt-32 px-4 sm:px-6 max-w-7xl mx-auto relative z-10 w-full overflow-x-clip">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 mb-6 w-full">
          <Link to="/blog" className="inline-flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-semibold hover:-translate-x-1 transition-transform text-sm sm:text-base shrink-0">
            <ArrowLeft size={18} /> Back to Articles
          </Link>

          <button
            onClick={handleTranslate}
            disabled={isTranslating}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-orange-100 dark:bg-orange-500/20 text-orange-700 dark:text-orange-400 font-bold hover:bg-orange-200 dark:hover:bg-orange-500/30 transition-colors shadow-sm disabled:opacity-70 text-xs sm:text-sm shrink-0 self-start sm:self-auto"
          >
            {isTranslating ? <Loader2 size={16} className="animate-spin" /> : <Languages size={16} />}
            {isTranslating ? "Translating..." : (translatedContent ? "Read in English" : "Read in Hindi (हिंदी)")}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Main Article Card */}
          <motion.article
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="lg:col-span-8 min-w-0 w-full bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl p-4 sm:p-6 md:p-8 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm text-base sm:text-lg text-slate-700 dark:text-slate-300 leading-relaxed break-words overflow-x-clip"
          >
            {coverImage && (
              <div className="relative w-full h-[26vh] sm:h-[38vh] md:h-[46vh] rounded-xl overflow-hidden mb-6 border border-slate-100 dark:border-slate-800">
                <LazyImage src={coverImage} alt={post.title} className="w-full h-full object-cover" />
                <div className="absolute top-4 left-4 bg-white dark:bg-slate-900 rounded-xl px-3.5 py-2 text-center shadow-md border border-slate-100 dark:border-slate-800">
                  <div className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-none">
                    {badgeDay}
                  </div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                    {badgeMonth}
                  </div>
                </div>
              </div>
            )}

            {/* Meta Row matching reference layout */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-2 font-medium">
                <span className="w-7 h-7 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <User size={13} />
                </span>
                By Vishal Mall
              </span>
              <span className="inline-flex items-center gap-2 font-medium">
                <span className="w-7 h-7 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Tag size={13} />
                </span>
                {post.category}
              </span>
              <span className="inline-flex items-center gap-2 font-medium">
                <span className="w-7 h-7 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Clock size={13} />
                </span>
                {readingMinutes} min read
              </span>
              {post.wordCount > 0 && (
                <span className="inline-flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-400">
                  <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <BookOpen size={13} />
                  </span>
                  {post.wordCount.toLocaleString()} words
                </span>
              )}
            </div>

            <hr className="border-slate-200/80 dark:border-slate-800 my-5" />

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-4 leading-tight text-slate-900 dark:text-white break-words">
              {translatedContent ? translatedContent.title : post.title}
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed mb-8 break-words">
              {translatedContent ? translatedContent.briefDescription : post.briefDescription}
            </p>

            <BlogMarkdown content={translatedContent ? translatedContent.fullContent : post.fullContent} />

            {post.keywords && post.keywords.length > 0 && (
              <div className="mt-12 pt-6 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-2 not-prose max-w-full overflow-hidden">
                <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400 mr-2 font-medium text-sm shrink-0">
                  <Tag size={16} /> Tags:
                </span>
                {post.keywords.map((kw, i) => (
                  <span key={i} className="px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 [overflow-wrap:anywhere] break-words max-w-full">
                    #{kw}
                  </span>
                ))}
              </div>
            )}
          </motion.article>

          {/* Right Sidebar matching reference design */}
          <div className="lg:col-span-4 min-w-0">
            <BlogAuthorSidebar tableOfContents={tableOfContents} />
          </div>
        </div>
      </main>

      {/* Global Clean Footer */}
      <footer className="mt-20 py-12 px-6 border-t border-slate-200/60 dark:border-slate-800/60 bg-white/60 dark:bg-slate-950/60 text-center relative z-10 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap justify-center gap-5">
            <Link to="/" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Home</Link>
            <Link to="/sticky-notes" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Sticky Notes</Link>
            <Link to="/online-notebook" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Notepad</Link>
            <Link to="/whiteboard" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Whiteboard</Link>
            <Link to="/tools" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">Tools</Link>
            <Link to="/about" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">About</Link>
          </div>
          <div>
            <a href="https://vishalmall.vercel.app/" target="_blank" rel="noopener noreferrer" className="text-indigo-600 dark:text-indigo-400 hover:underline font-bold mr-3">
              Developer
            </a>
            <span>&copy; {new Date().getFullYear()} Stiknex. All rights reserved.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default BlogDetail;
