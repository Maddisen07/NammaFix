import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DICTIONARY } from '../utils/i18n';

const TEXT_SIZE_KEY = 'nammafix_text_size';
const CONTRAST_KEY = 'nammafix_high_contrast';
const LANG_KEY = 'nammafix_lang';

const AccessibilityContext = createContext(null);

export function AccessibilityProvider({ children }) {
  const [textSize, setTextSize] = useState(() => {
    const saved = localStorage.getItem(TEXT_SIZE_KEY);
    return ['sm', 'md', 'lg'].includes(saved) ? saved : 'md';
  });

  const [highContrast, setHighContrast] = useState(() => {
    return localStorage.getItem(CONTRAST_KEY) === 'true';
  });

  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'kn' ? 'kn' : 'en';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-text-size', textSize);
    localStorage.setItem(TEXT_SIZE_KEY, textSize);
  }, [textSize]);

  useEffect(() => {
    const root = document.documentElement;
    if (highContrast) {
      root.setAttribute('data-contrast', 'high');
    } else {
      root.removeAttribute('data-contrast');
    }
    localStorage.setItem(CONTRAST_KEY, String(highContrast));
  }, [highContrast]);

  useEffect(() => {
    document.documentElement.setAttribute('lang', lang);
    localStorage.setItem(LANG_KEY, lang);
  }, [lang]);

  const toggleHighContrast = useCallback(() => {
    setHighContrast((prev) => !prev);
  }, []);

  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'en' ? 'kn' : 'en'));
  }, []);

  const t = useCallback(
    (key) => {
      return DICTIONARY[lang]?.[key] || DICTIONARY.en[key] || key;
    },
    [lang]
  );

  return (
    <AccessibilityContext.Provider
      value={{
        textSize,
        setTextSize,
        highContrast,
        toggleHighContrast,
        lang,
        setLang,
        toggleLang,
        t,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error('useAccessibility must be used inside AccessibilityProvider');
  }
  return ctx;
}
