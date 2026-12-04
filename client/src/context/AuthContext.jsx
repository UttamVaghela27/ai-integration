import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, TOKEN_STORAGE_KEY } from '../services/api.js';

const THEME_STORAGE_KEY = 'nexusai_theme';
const LOCAL_SETTINGS_KEY = 'nexusai_local_settings';

const AuthContext = createContext(null);

function applyThemeClass(theme) {
  const isDark = theme !== 'light';
  document.documentElement.classList.toggle('dark', isDark);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [theme, setThemeState] = useState(
    () => localStorage.getItem(THEME_STORAGE_KEY) || 'dark'
  );
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem(LOCAL_SETTINGS_KEY);
      return saved ? JSON.parse(saved) : { selectedProvider: 'openrouter', selectedModel: '', theme: 'dark' };
    } catch {
      return { selectedProvider: 'openrouter', selectedModel: '', theme: 'dark' };
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  useEffect(() => {
    applyThemeClass(theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const loadSession = useCallback(async () => {
    const existingToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!existingToken) {
      setLoading(false);
      return;
    }

    try {
      const [meRes, settingsRes] = await Promise.all([
        api.get('/auth/me'),
        api.get('/settings'),
      ]);
      setUser(meRes.data.data.user);
      const userSettings = settingsRes.data.data.settings;
      if (userSettings) {
        setSettings(userSettings);
        if (userSettings.theme) {
          setThemeState(userSettings.theme);
        }
      }
    } catch {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setToken('');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = useCallback(async ({ email, password }) => {
    const res = await api.post('/auth/login', { email, password });
    const { token: newToken, user: loggedUser, settings: userSettings } = res.data.data;
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);
    setUser(loggedUser);
    if (userSettings) {
      setSettings(userSettings);
      if (userSettings.theme) setThemeState(userSettings.theme);
    }
    return loggedUser;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    const res = await api.post('/auth/register', { name, email, password });
    const { token: newToken, user: createdUser, settings: userSettings } = res.data.data;
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);
    setUser(createdUser);
    if (userSettings) {
      setSettings(userSettings);
      if (userSettings.theme) setThemeState(userSettings.theme);
    }
    return createdUser;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken('');
    setUser(null);
  }, []);

  const saveSettings = useCallback(
    async (partial) => {
      const optimistic = { ...settings, ...partial };
      setSettings(optimistic);
      localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(optimistic));
      if (partial.theme) {
        setThemeState(partial.theme);
      }

      if (localStorage.getItem(TOKEN_STORAGE_KEY)) {
        const res = await api.put('/settings', partial);
        const persisted = res.data.data.settings;
        setSettings(persisted);
        localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(persisted));
        return persisted;
      }
      return optimistic;
    },
    [settings]
  );

  const toggleTheme = useCallback(async () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setThemeState(nextTheme);
    try {
      await saveSettings({ theme: nextTheme });
    } catch {
      // Theme already applied locally
    }
  }, [theme, saveSettings]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        loading,
        theme,
        settings,
        login,
        register,
        logout,
        saveSettings,
        toggleTheme,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
