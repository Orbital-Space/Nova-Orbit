// ====================================================================
// UPDATE: src/AppRouter.jsx (update the import section at the top)
// ====================================================================

import { createBrowserRouter, Link, RouterProvider } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { FileSystemProvider } from './contexts/FileSystemContext';
import { BlockchainProvider } from './contexts/BlockchainContext';
import { EditorProvider } from './contexts/EditorContext';
import { ToastProvider } from './contexts/ToastContext';
import ErrorBoundary from './components/common/ErrorBoundary';
import ToastContainer from './components/common/ToastContainer';
import App from './App';
import BackendCodePage from './pages/BackendCodePage';
import AccountsPage from './pages/AccountsPage';
import DeployPage from './pages/DeployPage';
import InteractPage from './pages/InteractPage';
import ExplorerPage from './pages/ExplorerPage';
import APIDebugTester from './components/debug/APIDebugTester';
import TransactionsPage from './pages/TransactionsPage';
// Create the router configuration
const createRoutes = () => [
    {
      path: '/',
      element: <App />
    },
    {
      path: '/backend-code',
      element: <BackendCodePage />
    },
    {
      path: '/backend-code/:projectName',
      element: <BackendCodePage />
    },
    {
      path: '/accounts',
      element: <AccountsPage />
    },
    {
      path: '/deploy',
      element: <DeployPage />
    },
    {
      path: '/interact',
      element: <InteractPage />
    },
    {
      path: '/explorer',
      element: <ExplorerPage />
    },
    ...(import.meta.env.DEV
      ? [
          {
            path: '/debug',
            element: <APIDebugTester />
          }
        ]
      : []),
    {
        path: '/transactions',
        element: <TransactionsPage />
    },
    {
      path: '*',
      element: (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100vh',
            backgroundColor: 'var(--background-primary, #1e1e1e)',
            color: 'var(--text-primary, #ffffff)',
            textAlign: 'center',
            padding: '24px'
          }}
        >
          <h1 style={{ fontSize: '48px', margin: '0 0 8px' }}>404</h1>
          <p style={{ margin: '0 0 20px', opacity: 0.8 }}>Page not found</p>
          <Link to="/" style={{ color: 'var(--accent-primary, #3b82f6)', textDecoration: 'underline' }}>
            Back to IDE Editor
          </Link>
        </div>
      )
    }
  ];

const AppRouter = () => {
  // First, create a router with the routes
  const router = createBrowserRouter(createRoutes());

  // Then wrap the RouterProvider with all your context providers
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <FileSystemProvider>
            <BlockchainProvider>
              <EditorProvider>
                <RouterProvider router={router} />
                <ToastContainer />
              </EditorProvider>
            </BlockchainProvider>
          </FileSystemProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
};

export default AppRouter;