import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import i18n from '../i18n'

type Lang = 'fr' | 'en'

interface LanguageStore {
  lang: Lang
  setLang: (lang: Lang) => void
}

export const useLanguageStore = create<LanguageStore>()(
  persist(
    (set) => ({
      lang: 'fr',
      setLang: (lang) => {
        i18n.changeLanguage(lang)
        set({ lang })
      },
    }),
    {
      name: 'medtrack-lang',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        if (state?.lang) i18n.changeLanguage(state.lang)
      },
    },
  ),
)
