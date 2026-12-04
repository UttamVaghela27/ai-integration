import { useState } from 'react';
import { CheckCircle2, KeyRound, Moon, Save, ShieldCheck, Sun, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useAiWorkspace } from '../context/AiWorkspaceContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../services/api.js';
import { ProviderSelector } from '../components/ProviderSelector.jsx';
import { ModelSelector } from '../components/ModelSelector.jsx';

export function Settings() {
  const { user, theme, saveSettings } = useAuth();
  const {
    providers,
    selectedProvider,
    selectedModel,
    currentModels,
    modelsLoading,
    selectProvider,
    selectModel,
    fetchModels,
  } = useAiWorkspace();
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await saveSettings({
        selectedProvider,
        selectedModel,
        theme,
      });
      toast.success('Settings saved to your profile');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to save settings'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* User Profile Card */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
            <UserIcon className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {user?.name || 'Authenticated User'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">{user?.email}</p>
            {user?.createdAt && (
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                Member since {new Date(user.createdAt).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Default Provider & Model */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 space-y-5">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Default AI Provider & Model
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Your preferences are persisted in MongoDB and synced across sessions
          </p>
        </div>

        <ProviderSelector
          providers={providers}
          selectedProvider={selectedProvider}
          onSelect={selectProvider}
        />

        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Default Model
          </label>
          <ModelSelector
            models={currentModels}
            selectedModel={selectedModel}
            onSelectModel={(id) => selectModel(id)}
            onRefresh={() => fetchModels(selectedProvider, { refresh: true })}
            loading={modelsLoading}
            providerLabel={selectedProvider.toUpperCase()}
          />
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Appearance</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Choose between light and dark theme
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 max-w-sm">
          <button
            type="button"
            onClick={() => saveSettings({ theme: 'light' })}
            className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-medium transition-all cursor-pointer ${
              theme === 'light'
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Sun className="w-4 h-4" />
            Light
          </button>
          <button
            type="button"
            onClick={() => saveSettings({ theme: 'dark' })}
            className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-medium transition-all cursor-pointer ${
              theme === 'dark'
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Moon className="w-4 h-4" />
            Dark
          </button>
        </div>
      </section>

      {/* Server API Key Security Status */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Backend API Key Status
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Provider API keys are stored securely in <code className="font-mono">server/.env</code> and never exposed to the browser.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {providers.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 flex items-center justify-between"
            >
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">{p.name}</div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {p.id.toUpperCase()}_API_KEY
                </div>
              </div>
              {p.configured ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              ) : (
                <KeyRound className="w-4 h-4 text-amber-500" />
              )}
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={handleSaveAll}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-4 py-2 text-sm font-semibold transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </section>
    </div>
  );
}
