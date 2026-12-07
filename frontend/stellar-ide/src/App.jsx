import { useState, useEffect } from 'react';
import Header from './components/layout/Header';
import Sidebar from './components/layout/Sidebar';
import Footer from './components/layout/Footer';
import WorkspaceLayout from './components/layout/WorkspaceLayout';

function App() {
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 600);

    return () => clearTimeout(timer);
  }, []);

  if (isLoading) {
    return (
      <div className="loading-screen">
        <div className="stars-background"></div>
        <div className="loading-container">
          <div className="stellar-logo">
            <span className="logo-text">NovaOrbit</span>
            <div className="orbit-container">
              <div className="planet"></div>
              <div className="orbit">
                <div className="satellite"></div>
              </div>
            </div>
          </div>
          <div className="loading-bar">
            <div className="loading-progress"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <Header />
      <div className="main-content">
        <Sidebar />
        <WorkspaceLayout />
      </div>
      <Footer />
    </div>
  );
}

export default App;