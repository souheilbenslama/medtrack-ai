import { Link } from 'react-router-dom'
import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Brain, BarChart2, Zap, Target, Clock,
  Upload, Sparkles, TrendingUp, ArrowRight,
  CheckCircle2, Star, BookOpen, FlaskConical,
} from 'lucide-react'
import { useAuthStore } from '../store/auth'

export default function Landing() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const { t } = useTranslation()

  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  const features = [
    {
      icon: Zap,
      gradient: 'from-yellow-400 to-orange-500',
      bg: 'bg-orange-50',
      title: t('landing.features.aiQuestionsTitle'),
      desc: t('landing.features.aiQuestionsDesc'),
    },
    {
      icon: BarChart2,
      gradient: 'from-blue-500 to-indigo-600',
      bg: 'bg-blue-50',
      title: t('landing.features.retentionTitle'),
      desc: t('landing.features.retentionDesc'),
    },
    {
      icon: Clock,
      gradient: 'from-violet-500 to-purple-600',
      bg: 'bg-violet-50',
      title: t('landing.features.spacedTitle'),
      desc: t('landing.features.spacedDesc'),
    },
    {
      icon: Target,
      gradient: 'from-emerald-500 to-teal-600',
      bg: 'bg-emerald-50',
      title: t('landing.features.readyTitle'),
      desc: t('landing.features.readyDesc'),
    },
    {
      icon: FlaskConical,
      gradient: 'from-rose-500 to-pink-600',
      bg: 'bg-rose-50',
      title: t('landing.features.simulationsTitle'),
      desc: t('landing.features.simulationsDesc'),
    },
    {
      icon: BookOpen,
      gradient: 'from-cyan-500 to-sky-600',
      bg: 'bg-cyan-50',
      title: t('landing.features.reciteTitle'),
      desc: t('landing.features.reciteDesc'),
    },
  ]

  const steps = [
    { n: '01', icon: Upload, title: t('landing.steps.importTitle'), desc: t('landing.steps.importDesc') },
    { n: '02', icon: Sparkles, title: t('landing.steps.generateTitle'), desc: t('landing.steps.generateDesc') },
    { n: '03', icon: TrendingUp, title: t('landing.steps.trackTitle'), desc: t('landing.steps.trackDesc') },
  ]

  const stats = [
    { value: '10 000+', label: t('landing.stats.questions') },
    { value: '94%', label: t('landing.stats.success') },
    { value: '6', label: t('landing.stats.specialties') },
    { value: 'SM-2', label: t('landing.stats.algorithm') },
  ]

  return (
    <div className="min-h-screen bg-white font-[Inter,sans-serif]">

      {/* ── Nav ── */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-100 px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-md shadow-blue-200">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-gray-900 text-lg tracking-tight">MedTrack AI</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm text-gray-500 hover:text-gray-800 font-medium px-3 py-2 transition-colors">
              {t('landing.navSignIn')}
            </Link>
            <Link
              to="/register"
              className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity shadow-md shadow-blue-200/50"
            >
              {t('landing.navGetStarted')}
            </Link>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="relative overflow-hidden bg-slate-950">
        {/* Background decoration */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[500px] bg-gradient-to-b from-blue-600/20 to-transparent rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-0 w-96 h-96 bg-indigo-900/30 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-violet-900/20 rounded-full blur-3xl" />
          {/* Dot grid */}
          <svg className="absolute inset-0 w-full h-full opacity-[0.04]" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="dots" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1.5" fill="white" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#dots)" />
          </svg>
        </div>

        <div className="relative max-w-7xl mx-auto px-6 pt-24 pb-32 text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 text-blue-300 px-4 py-1.5 rounded-full text-sm font-medium mb-8">
            <Sparkles className="w-3.5 h-3.5" />
            {t('landing.heroBadge')}
          </div>

          {/* Headline */}
          <h1 className="text-5xl sm:text-6xl font-extrabold text-white mb-6 leading-[1.1] tracking-tight">
            {t('landing.heroHeadline1')}
            <br />
            <span className="bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">
              {t('landing.heroHeadline2')}
            </span>
          </h1>

          <p className="text-lg text-slate-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            {t('landing.heroSubtitle')}
          </p>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/register"
              className="group flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-8 py-3.5 rounded-xl text-base font-semibold hover:opacity-90 transition-opacity shadow-xl shadow-blue-900/40"
            >
              {t('landing.heroCtaPrimary')}
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
            <Link
              to="/login"
              className="flex items-center gap-2 text-slate-300 border border-slate-700 hover:border-slate-500 hover:text-white px-8 py-3.5 rounded-xl text-base font-semibold transition-colors"
            >
              {t('landing.heroCtaSecondary')}
            </Link>
          </div>

          {/* Floating stat pills */}
          <div className="mt-16 flex flex-wrap items-center justify-center gap-3">
            {stats.map((s) => (
              <div key={s.label} className="flex items-center gap-2.5 bg-white/5 border border-white/10 backdrop-blur-sm px-4 py-2.5 rounded-full">
                <span className="text-white font-bold text-sm">{s.value}</span>
                <span className="text-slate-400 text-xs">{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Wave divider */}
        <div className="absolute bottom-0 left-0 right-0">
          <svg viewBox="0 0 1440 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full" preserveAspectRatio="none">
            <path d="M0 60L1440 60L1440 20C1200 60 960 0 720 20C480 40 240 0 0 20L0 60Z" fill="white"/>
          </svg>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="max-w-7xl mx-auto px-6 py-24">
        <div className="text-center mb-16">
          <p className="text-blue-600 font-semibold text-sm uppercase tracking-widest mb-3">{t('landing.howItWorks')}</p>
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">{t('landing.howTitle')}</h2>
          <p className="text-gray-500 max-w-xl mx-auto">{t('landing.howSubtitle')}</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 relative">
          {/* Connector line */}
          <div className="hidden md:block absolute top-12 left-1/4 right-1/4 h-px bg-gradient-to-r from-blue-200 via-indigo-200 to-blue-200" />

          {steps.map(({ n, icon: Icon, title, desc }) => (
            <div key={n} className="relative text-center group">
              <div className="relative inline-flex flex-col items-center">
                <div className="w-24 h-24 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-3xl flex items-center justify-center mb-5 shadow-xl shadow-blue-200 group-hover:shadow-blue-300 transition-shadow mx-auto">
                  <Icon className="w-10 h-10 text-white" />
                </div>
                <span className="absolute -top-2 -right-2 w-7 h-7 bg-slate-900 text-white text-xs font-bold rounded-full flex items-center justify-center border-2 border-white shadow">
                  {n.slice(1)}
                </span>
              </div>
              <h3 className="font-bold text-gray-900 text-lg mb-2">{title}</h3>
              <p className="text-gray-500 text-sm leading-relaxed max-w-xs mx-auto">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features ── */}
      <section className="bg-slate-50 py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <p className="text-blue-600 font-semibold text-sm uppercase tracking-widest mb-3">{t('landing.featuresLabel')}</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">{t('landing.featuresTitle')}</h2>
            <p className="text-gray-500 max-w-xl mx-auto">{t('landing.featuresSubtitle')}</p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map(({ icon: Icon, gradient, bg, title, desc }) => (
              <div
                key={title}
                className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all group"
              >
                <div className={`w-11 h-11 ${bg} rounded-xl flex items-center justify-center mb-4`}>
                  <div className={`w-7 h-7 bg-gradient-to-br ${gradient} rounded-lg flex items-center justify-center`}>
                    <Icon className="w-4 h-4 text-white" />
                  </div>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2 group-hover:text-blue-700 transition-colors">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Testimonial / trust strip ── */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-3xl p-10 sm:p-14 text-center relative overflow-hidden">
          <div className="absolute inset-0 opacity-10">
            <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="dots2" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
                  <circle cx="2" cy="2" r="1.5" fill="white" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#dots2)" />
            </svg>
          </div>
          <div className="relative">
            <div className="flex items-center justify-center gap-1 mb-5">
              {[1,2,3,4,5].map(i => (
                <Star key={i} className="w-5 h-5 text-yellow-300 fill-yellow-300" />
              ))}
            </div>
            <blockquote className="text-white text-xl sm:text-2xl font-semibold mb-6 max-w-2xl mx-auto leading-relaxed">
              {t('landing.testimonial')}
            </blockquote>
            <p className="text-blue-200 text-sm font-medium">{t('landing.testimonialAuthor')}</p>

            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/register"
                className="group flex items-center gap-2 bg-white text-blue-700 px-8 py-3.5 rounded-xl text-base font-bold hover:bg-blue-50 transition-colors shadow-lg"
              >
                {t('landing.joinFree')}
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
              <p className="text-blue-200 text-sm">{t('landing.noCard')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-gray-100 py-10 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center">
              <Brain className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-gray-900 text-sm">MedTrack AI</span>
          </div>
          <p className="text-sm text-gray-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
            {t('landing.footerTagline')}
          </p>
          <p className="text-xs text-gray-400">© 2025 MedTrack AI</p>
        </div>
      </footer>
    </div>
  )
}
