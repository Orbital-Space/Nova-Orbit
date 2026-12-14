import { useState, useEffect } from 'react';
import Header from './components/layout/Header';
import Sidebar from './components/layout/Sidebar';
import Footer from './components/layout/Footer';
import WorkspaceLayout from './components/layout/WorkspaceLayout';
import NewProjectModal from './components/projects/NewProjectModal';

function App() {
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [showNewProject, setShowNewProject] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const toggleAI = () => setIsAIOpen((open) => !open);
  const openNewProject = () => setShowNewProject(true);
  const closeNewProject = () => setShowNewProject(false);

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
        <Sidebar isAIOpen={isAIOpen} onToggleAI={toggleAI} onNewProject={openNewProject} />
        <WorkspaceLayout isAIOpen={isAIOpen} onToggleAI={toggleAI} onNewProject={openNewProject} />
      </div>
      {showNewProject && (
        <NewProjectModal onClose={closeNewProject} onProjectCreated={closeNewProject} />
      )}
      <Footer />
    </div>
  );
}

export default App;