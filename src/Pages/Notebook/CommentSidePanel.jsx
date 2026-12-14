import React, { useEffect, useMemo, useRef, useState } from 'react';
import Style from './CommentSidePanel.module.css';

const PALETTE = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ef4444', '#14b8a6'];
const colorFor = (name = '') => {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
};
const initials = (name = '?') => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || '?';
const timeAgo = (iso) => {
  if (!iso) return 'Recent';
  const d = new Date(iso); const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

const Avatar = ({ name, size = 28 }) => (
  <span
    aria-hidden="true"
    style={{
      width: size, height: size, borderRadius: '50%', background: colorFor(name), color: '#fff',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.4, fontWeight: 700, flex: 'none',
    }}
  >
    {initials(name)}
  </span>
);

const CommentSidePanel = ({
  isOpen, onClose, darkMode, comments = [], activeCommentId, currentUser,
  activeSelectionText = '', onAddComment, onReplyComment, onEditComment,
  onResolveComment, onDeleteComment, onJumpToComment,
}) => {
  const [newCommentText, setNewCommentText] = useState('');
  const [filter, setFilter] = useState('all');
  const [replyFor, setReplyFor] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [editing, setEditing] = useState(null);
  const [editText, setEditText] = useState('');
  const activeRef = useRef(null);

  useEffect(() => {
    if (isOpen && activeRef.current) activeRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activeCommentId, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const counts = useMemo(() => ({
    all: comments.length,
    open: comments.filter((c) => !c.resolved).length,
    resolved: comments.filter((c) => c.resolved).length,
  }), [comments]);

  if (!isOpen) return null;

  const me = currentUser?.name || 'You';
  const submit = (e) => {
    e.preventDefault();
    const t = newCommentText.trim();
    if (!t) return;
    onAddComment?.(t);
    setNewCommentText('');
  };
  const submitReply = (id) => {
    const t = replyText.trim();
    if (!t) return;
    onReplyComment?.(id, t);
    setReplyFor(null); setReplyText('');
  };
  const saveEdit = (id) => {
    const t = editText.trim();
    if (t) onEditComment?.(id, t);
    setEditing(null);
  };

  const list = comments.filter((c) => (filter === 'active' ? !c.resolved : filter === 'resolved' ? c.resolved : true));

  return (
    <aside className={`${Style.panel} ${darkMode ? Style.darkPanel : ''}`} aria-label="Comments margin panel">
      <div className={Style.header}>
        <div className={Style.headerTitle}>
          <i className="fa-solid fa-comments" style={{ color: '#6366f1' }}></i>
          <span>Comments ({counts.all})</span>
        </div>
        <button type="button" className={Style.closeBtn} onClick={onClose} aria-label="Close comments panel" title="Close panel (Esc)">
          <i className="fa-solid fa-xmark"></i>
        </button>
      </div>

      <div className={Style.filterTabs}>
        {[['all', 'All', counts.all], ['active', 'Open', counts.open], ['resolved', 'Resolved', counts.resolved]].map(([k, l, n]) => (
          <button key={k} type="button" className={`${Style.filterBtn} ${filter === k ? Style.activeFilter : ''}`} onClick={() => setFilter(k)}>
            {l} ({n})
          </button>
        ))}
      </div>

      <form className={Style.addCommentBox} onSubmit={submit}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <Avatar name={me} size={24} />
          <strong style={{ fontSize: 12 }}>{me}</strong>
        </div>
        {activeSelectionText ? (
          <div className={Style.selectedSnippet}>
            <i className="fa-solid fa-quote-left"></i>
            <span>“{activeSelectionText.length > 60 ? activeSelectionText.slice(0, 60) + '…' : activeSelectionText}”</span>
          </div>
        ) : (
          <div className={Style.noSelectionTip}>
            <i className="fa-solid fa-circle-info"></i>
            <span>Select text in the note, then open Comments to attach your comment to it.</span>
          </div>
        )}
        <textarea
          autoFocus
          className={Style.input}
          placeholder="Add a comment…  (Ctrl+Enter to post)"
          value={newCommentText}
          onChange={(e) => setNewCommentText(e.target.value)}
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') submit(e); }}
          rows={3}
        />
        <div className={Style.addBtnRow}>
          <button type="submit" className={Style.submitBtn} disabled={!newCommentText.trim()}>
            <i className="fa-solid fa-paper-plane"></i>
            <span>Post Comment</span>
          </button>
        </div>
      </form>

      <div className={Style.commentsList}>
        {list.length === 0 ? (
          <div className={Style.emptyState}>
            <i className="fa-regular fa-comment-dots"></i>
            <p>No comments here yet</p>
            <span>Select text, then use Review → New Comment.</span>
          </div>
        ) : list.map((c) => {
          const isActive = c.id === activeCommentId;
          const author = c.author || 'Unknown';
          const mine = !c.authorId || c.authorId === currentUser?.id || author === me;
          return (
            <div
              key={c.id}
              ref={isActive ? activeRef : null}
              className={`${Style.commentCard} ${c.resolved ? Style.resolvedCard : ''}`}
              style={isActive ? { outline: '2px solid #6366f1', outlineOffset: 1 } : undefined}
              onClick={() => onJumpToComment?.(c.id)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <Avatar name={author} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, lineHeight: 1.2 }}>{author}{mine && <span style={{ fontWeight: 500, opacity: 0.6 }}> (you)</span>}</div>
                  <div className={Style.cardTime} title={c.createdAt ? new Date(c.createdAt).toLocaleString() : ''}>
                    {timeAgo(c.createdAt)}{c.editedAt ? ' · edited' : ''}
                  </div>
                </div>
                {c.resolved && <span style={{ fontSize: 11, color: '#16a34a', fontWeight: 700 }}>✓ Resolved</span>}
              </div>

              {(c.quote || c.selectedText) && (
                <div className={Style.cardSnippet}>
                  <i className="fa-solid fa-highlighter"></i>
                  <span>“{c.quote || c.selectedText}”</span>
                </div>
              )}

              {editing === c.id ? (
                <div onClick={(e) => e.stopPropagation()}>
                  <textarea className={Style.input} rows={3} value={editText} autoFocus onChange={(e) => setEditText(e.target.value)} />
                  <div className={Style.cardActions}>
                    <button type="button" className={Style.actionBtn} onClick={() => saveEdit(c.id)}>Save</button>
                    <button type="button" className={Style.actionBtn} onClick={() => setEditing(null)}>Cancel</button>
                  </div>
                </div>
              ) : (
                <p className={Style.cardText}>{c.text || <em style={{ opacity: 0.6 }}>(no text)</em>}</p>
              )}

              {(c.replies || []).map((r) => (
                <div key={r.id} style={{ display: 'flex', gap: 8, marginTop: 8, paddingLeft: 10, borderLeft: `2px solid ${colorFor(r.author)}` }}>
                  <Avatar name={r.author} size={22} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 700 }}>{r.author} <span style={{ fontWeight: 400, opacity: 0.6 }}>· {timeAgo(r.createdAt)}</span></div>
                    <div style={{ fontSize: 13, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{r.text}</div>
                  </div>
                </div>
              ))}

              <div className={Style.cardFooter} onClick={(e) => e.stopPropagation()}>
                <div className={Style.cardActions}>
                  <button type="button" className={Style.actionBtn} onClick={() => { setReplyFor(replyFor === c.id ? null : c.id); setReplyText(''); }} title="Reply">
                    <i className="fa-solid fa-reply"></i><span>Reply</span>
                  </button>
                  {mine && editing !== c.id && (
                    <button type="button" className={Style.actionBtn} onClick={() => { setEditing(c.id); setEditText(c.text || ''); }} title="Edit">
                      <i className="fa-solid fa-pen"></i>
                    </button>
                  )}
                  <button type="button" className={`${Style.actionBtn} ${c.resolved ? Style.activeResolve : ''}`} onClick={() => onResolveComment?.(c.id)} title={c.resolved ? 'Reopen comment' : 'Mark as resolved'}>
                    <i className="fa-solid fa-check"></i><span>{c.resolved ? 'Reopen' : 'Resolve'}</span>
                  </button>
                  <button type="button" className={`${Style.actionBtn} ${Style.deleteBtn}`} onClick={() => { if (window.confirm('Delete this comment?')) onDeleteComment?.(c.id); }} title="Delete comment">
                    <i className="fa-solid fa-trash-can"></i>
                  </button>
                </div>
              </div>

              {replyFor === c.id && (
                <div onClick={(e) => e.stopPropagation()} style={{ marginTop: 8 }}>
                  <textarea className={Style.input} rows={2} autoFocus placeholder={`Reply as ${me}…`} value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') submitReply(c.id); }} />
                  <div className={Style.cardActions}>
                    <button type="button" className={Style.actionBtn} disabled={!replyText.trim()} onClick={() => submitReply(c.id)}>Send</button>
                    <button type="button" className={Style.actionBtn} onClick={() => setReplyFor(null)}>Cancel</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
};

export default CommentSidePanel;
