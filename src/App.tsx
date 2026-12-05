import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slide, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './styles/acadesk.css';

import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AuthCallbackHandler from './components/AuthCallbackHandler';
import AppShell from './components/AppShell';
import NotFound from './components/NotFound';
import LoginPage from './pages/LoginPage';
import HomePage from './pages/HomePage';
import ModulePage from './pages/ModulePage';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 1000 * 30, retry: 1, refetchOnWindowFocus: false } },
});

export default function App() {
  // 이메일 확인·비밀번호 재설정 링크는 해시 없는 /auth/callback으로 복귀하므로 HashRouter를 만들기 전에 처리합니다.
  if (window.location.pathname === '/auth/callback') return <AuthCallbackHandler />;
  return (
    // AuthProvider가 조회 캐시를 사용하므로 QueryClientProvider 안에 배치합니다.
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <HashRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
              <Route path="/" element={<Navigate to="/home" replace />} />
              <Route path="/home" element={<HomePage />} />
              <Route path="/classes/:mode/:page" element={<ModulePage />} />
              <Route path="/materials/stock/:bookId" element={<ModulePage />} />
              <Route path="/:tab/:page" element={<ModulePage />} />
              <Route path="/:tab" element={<ModulePage />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
          <ToastContainer position="bottom-center" autoClose={2800} closeOnClick pauseOnFocusLoss={false} hideProgressBar closeButton={false} transition={Slide} theme="dark" limit={3} />
        </HashRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
