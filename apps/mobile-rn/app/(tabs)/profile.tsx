import { View, Text, TouchableOpacity, ScrollView, Alert } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import {
  LogOut, Globe, User as UserIcon, Mail, GraduationCap, Check, Award,
} from 'lucide-react-native'
import { useAuthStore } from '../../src/store/auth'
import { useLanguageStore } from '../../src/store/language'

const EXAM_TYPES: { value: string; labelKey: string; fallback: string }[] = [
  { value: 'usmle', labelKey: 'mobile.examTypes.usmle', fallback: 'USMLE (US)' },
  { value: 'ecn', labelKey: 'mobile.examTypes.ecn', fallback: 'ECN / EDN (FR)' },
  { value: 'mccqe', labelKey: 'mobile.examTypes.mccqe', fallback: 'MCCQE (CA)' },
  { value: 'plab', labelKey: 'mobile.examTypes.plab', fallback: 'PLAB (UK)' },
  { value: 'custom', labelKey: 'mobile.examTypes.custom', fallback: 'Personnalisé' },
]

export default function ProfileScreen() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const updateUser = useAuthStore((s) => s.updateUser)
  const lang = useLanguageStore((s) => s.lang)
  const setLang = useLanguageStore((s) => s.setLang)

  const examType = user?.examType ?? 'custom'

  const confirmLogout = () => {
    Alert.alert(t('mobile.profile.logoutTitle'), t('mobile.profile.logoutConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('mobile.profile.logout'), style: 'destructive', onPress: logout },
    ])
  }

  const initials = (user?.name ?? '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {/* Profile card */}
        <View
          className="bg-white border border-gray-100 rounded-3xl overflow-hidden mb-4"
        >
          <View style={{ height: 80, backgroundColor: '#2563eb' }} />
          <View className="px-5 pb-5 -mt-10">
            <View
              className="w-20 h-20 rounded-full bg-white items-center justify-center"
              style={{ borderWidth: 4, borderColor: '#fff' }}
            >
              <View className="w-full h-full rounded-full bg-blue-100 items-center justify-center">
                <Text className="text-blue-700 text-2xl font-bold">{initials}</Text>
              </View>
            </View>
            <Text className="text-gray-900 text-xl font-bold mt-3">{user?.name ?? '—'}</Text>
            <Text className="text-gray-500 text-sm">{user?.email ?? ''}</Text>
          </View>
        </View>

        {/* Account info */}
        <Text className="text-xs uppercase tracking-wide text-gray-400 font-semibold mb-2 ml-1">
          {t('mobile.profile.accountInfo')}
        </Text>
        <View className="bg-white border border-gray-100 rounded-2xl mb-4">
          <Row icon={<UserIcon size={18} color="#64748b" />} label={t('mobile.profile.name')} value={user?.name ?? '—'} />
          <Row icon={<Mail size={18} color="#64748b" />} label={t('mobile.profile.email')} value={user?.email ?? '—'} />
          <Row
            icon={<GraduationCap size={18} color="#64748b" />}
            label={t('mobile.profile.school')}
            value={user?.school ?? '—'}
            last
          />
        </View>

        {/* Exam type */}
        <Text className="text-xs uppercase tracking-wide text-gray-400 font-semibold mb-2 ml-1">
          {t('mobile.profile.examType')}
        </Text>
        <View className="bg-white border border-gray-100 rounded-2xl mb-2 overflow-hidden">
          {EXAM_TYPES.map((opt, i) => (
            <TouchableOpacity
              key={opt.value}
              onPress={() => updateUser({ examType: opt.value })}
              className={`flex-row items-center px-4 py-3.5 ${
                i < EXAM_TYPES.length - 1 ? 'border-b border-gray-100' : ''
              }`}
            >
              <Award size={18} color="#64748b" />
              <Text className="ml-3 flex-1 text-gray-900 font-medium">
                {t(opt.labelKey, { defaultValue: opt.fallback })}
              </Text>
              {examType === opt.value && <Check size={18} color="#2563eb" />}
            </TouchableOpacity>
          ))}
        </View>
        <Text className="text-[11px] text-gray-400 mb-6 ml-1">
          {t('mobile.profile.examTypeSaved')}
        </Text>

        {/* Language */}
        <Text className="text-xs uppercase tracking-wide text-gray-400 font-semibold mb-2 ml-1">
          {t('mobile.profile.language')}
        </Text>
        <View className="bg-white border border-gray-100 rounded-2xl mb-6 overflow-hidden">
          {(['fr', 'en'] as const).map((l, i) => (
            <TouchableOpacity
              key={l}
              onPress={() => setLang(l)}
              className={`flex-row items-center px-4 py-3.5 ${i === 0 ? 'border-b border-gray-100' : ''}`}
            >
              <Globe size={18} color="#64748b" />
              <Text className="ml-3 flex-1 text-gray-900 font-medium">
                {l === 'fr' ? 'Français' : 'English'}
              </Text>
              {lang === l && <Check size={18} color="#2563eb" />}
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout */}
        <TouchableOpacity
          onPress={confirmLogout}
          className="bg-white border border-red-100 rounded-2xl px-4 py-3.5 flex-row items-center justify-center"
        >
          <LogOut size={18} color="#dc2626" />
          <Text className="text-red-600 font-semibold ml-2">{t('mobile.profile.logout')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  )
}

function Row({
  icon, label, value, last,
}: { icon: React.ReactNode; label: string; value: string; last?: boolean }) {
  return (
    <View className={`flex-row items-center px-4 py-3.5 ${last ? '' : 'border-b border-gray-100'}`}>
      {icon}
      <Text className="ml-3 text-xs text-gray-500 w-20">{label}</Text>
      <Text className="flex-1 text-gray-900 font-medium" numberOfLines={1}>{value}</Text>
    </View>
  )
}
