import { useState } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import {
  LayoutDashboard,
  MessageSquarePlus,
  MessageSquare,
  Cpu,
  Settings,
  LogOut,
  Trash2,
  Pencil,
  Check,
  X,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useAiWorkspace } from '../context/AiWorkspaceContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../services/api.js';

export function Sidebar({ mobileOpen, onCloseMobile }) {
  const { user, logout } = useAuth();
  const { conversations, deleteConversation, updateConversation } = useAiWorkspace();
  const toast = useToast();
  const navigate = useNavigate();
  const { id: activeConversationId } = useParams();

  const [editingId, setEditingId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');

  const handleNewChat = () => {
    navigate('/chat');
    onCloseMobile?.();
  };

  const startRename = (e, conv) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingId(conv._id);
    setEditingTitle(conv.title || 'New Conversation');
  };

  const confirmRename = async (e, id) => {
    e.preventDefault();
    e.stopPropagation();
    if (!editingTitle.trim()) {
      setEditingId(null);
      return;
    }
    try {
      await updateConversation(id, { title: editingTitle.trim() });
      toast.success('Conversation renamed');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to rename conversation'));
    } finally {
      setEditingId(null);
    }
  };

  const handleDelete = async (e, id) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await deleteConversation(id);
      if (activeConversationId === id) {
        navigate('/chat');
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to delete conversation'));
    }
  };

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
    }`;

  const content = (
    <aside className="flex flex-col h-full w-72 bg-white dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800/80">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-slate-200 dark:border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-sm">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
              NexusAI
            </span>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-none mt-0.5">
              Multi-Provider Studio
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary actions & nav */}
      <div className="p-3 space-y-1.5 shrink-0">
        <button
          type="button"
          onClick={handleNewChat}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2.5 text-sm font-semibold shadow-xs transition-colors cursor-pointer"
        >
          <MessageSquarePlus className="w-4 h-4" />
          New Chat
        </button>

        <nav className="pt-2 space-y-1">
          <NavLink to="/dashboard" onClick={onCloseMobile} className={navLinkClass}>
            <LayoutDashboard className="w-4 h-4" />
            Dashboard
          </NavLink>
          <NavLink to="/models" onClick={onCloseMobile} className={navLinkClass}>
            <Cpu className="w-4 h-4" />
            AI Models
          </NavLink>
          <NavLink to="/settings" onClick={onCloseMobile} className={navLinkClass}>
            <Settings className="w-4 h-4" />
            Settings
          </NavLink>
        </nav>
      </div>

      {/* Chat History */}
      <div className="flex-1 min-h-0 flex flex-col px-3 pt-2">
        <div className="px-2 pb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Chat History
          </span>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            {conversations.length}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1 pr-1 pb-3">
          {conversations.length === 0 ? (
            <div className="px-3 py-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No saved chats yet. Start a conversation to save it here.
              </p>
            </div>
          ) : (
            conversations.map((conv) => {
              const isActive = activeConversationId === conv._id;
              const isEditing = editingId === conv._id;

              return (
                <div
                  key={conv._id}
                  onClick={() => {
                    if (!isEditing) {
                      navigate(`/chat/${conv._id}`);
                      onCloseMobile?.();
                    }
                  }}
                  className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white font-medium'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    {isEditing ? (
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') confirmRename(e, conv._id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        className="w-full rounded bg-white dark:bg-slate-950 border border-indigo-500 px-1.5 py-0.5 text-xs text-slate-900 dark:text-white focus:outline-none"
                      />
                    ) : (
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs leading-snug">
                          {conv.title || 'New Conversation'}
                        </div>
                        <div className="truncate text-[10px] text-slate-400 dark:text-slate-500">
                          {conv.provider} · {conv.model}
                        </div>
                      </div>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => confirmRename(e, conv._id)}
                        className="p-1 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-600"
                        aria-label="Save title"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingId(null);
                        }}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                        aria-label="Cancel rename"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => startRename(e, conv)}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                        aria-label="Rename conversation"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDelete(e, conv._id)}
                        className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-950 text-slate-500 hover:text-rose-600"
                        aria-label="Delete conversation"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* User profile & logout */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 shrink-0">
        <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-900/80 p-2.5">
          <NavLink
            to="/settings"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 min-w-0 flex-1"
          >
            <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {user?.name || 'User'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user?.email || ''}
              </div>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={logout}
            title="Logout"
            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
            aria-label="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:block shrink-0 h-full">{content}</div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
