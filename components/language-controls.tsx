"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { uiCopy, type Language } from "@/lib/ui-language";

export const LanguageContext = createContext<Language>("en");

export function useCopy() {
  return uiCopy(useContext(LanguageContext));
}

export function useSessionLanguage(scope: string) {
  const [selection, setSelection] = useState<{ scope: string; language: Language }>();
  const key = `game-night-language:${scope}`;
  useEffect(() => {
    try {
      setSelection({ scope, language: sessionStorage.getItem(key) === "fr" ? "fr" : "en" });
    } catch {
      setSelection({ scope, language: "en" });
    }
  }, [key, scope]);
  const language = selection?.scope === scope ? selection.language : "en";

  function select(language: Language) {
    setSelection({ scope, language });
    try { sessionStorage.setItem(key, language); } catch { /* Can still switch while this screen is open. */ }
  }
  return [language, select] as const;
}

export function LanguageSelect({ label, language, onChange }: {
  label: string;
  language: Language;
  onChange: (language: Language) => void;
}) {
  return (
    <select className="language-select" aria-label={label} value={language}
      onChange={(event) => onChange(event.target.value === "fr" ? "fr" : "en")}>
      <option value="en" lang="en">English</option>
      <option value="fr" lang="fr">Français</option>
    </select>
  );
}

export function FrenchLine({ original, translated }: { original: string; translated?: string }) {
  return translated && translated !== original
    ? <span className="french-line" lang="fr">{translated}</span> : null;
}
