import { createBrowserRouter, Navigate } from 'react-router-dom'
import Layout from './components/layout/Layout'
import ProtectedRoute from './components/layout/ProtectedRoute'
import Landing from './pages/Landing'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import AuthCallback from './pages/auth/AuthCallback'
import Dashboard from './pages/Dashboard'
import Courses from './pages/courses/Courses'
import SubjectDetail from './pages/subjects/SubjectDetail'
import SessionPage from './pages/session/SessionPage'
import SessionsPage from './pages/sessions/SessionsPage'
import ExamNight from './pages/exam-night/ExamNight'
import RecitePage from './pages/recite/RecitePage'
import ProfilePage from './pages/profile/ProfilePage'
import CalendarPage from './pages/calendar/CalendarPage'
import SimulationsPage from './pages/simulations/SimulationsPage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Landing />,
  },
  {
    path: '/login',
    element: <Login />,
  },
  {
    path: '/register',
    element: <Register />,
  },
  {
    path: '/auth/callback',
    element: <AuthCallback />,
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <Layout />,
        children: [
          { path: '/dashboard', element: <Dashboard /> },
          { path: '/courses', element: <Courses /> },
          { path: '/subjects/:subjectId', element: <SubjectDetail /> },
          { path: '/exam-night/:subjectId', element: <ExamNight /> },
          { path: '/profile', element: <ProfilePage /> },
          { path: '/calendar', element: <CalendarPage /> },
          { path: '/sessions',    element: <SessionsPage /> },
          { path: '/simulations', element: <SimulationsPage /> },
          { path: '/recite/:materialId', element: <RecitePage /> },
        ],
      },
      {
        path: '/session/:sessionId',
        element: <SessionPage />,
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
])
