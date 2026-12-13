import { create } from 'zustand'
import i18n from '../i18n'

interface LanguageStore {
  lang: string
  setLang: (lang: string) => void
}

export const useLanguageStore = create<LanguageStore>((set) => ({
  lang: localStorage.getItem('medtrack-lang') || 'fr',
  setLang: (lang: string) => {
    localStorage.setItem('medtrack-lang', lang)
    i18n.changeLanguage(lang)
    set({ lang })
  },
}))
