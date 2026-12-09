import React, { useState } from 'react';
import { usePatternStore } from './store/usePatternStore';
import { HomeView } from './components/HomeView';
import { NewProjectWizard } from './components/NewProjectWizard';
import { EditorWorkspace } from './components/EditorWorkspace';
import type { PatternDocument } from './types/pattern';

export const App: React.FC = () => {
  const activeDocument = usePatternStore((s) => s.document);
  const openDocument = usePatternStore((s) => s.openDocument);
  const [showWizard, setShowWizard] = useState(false);

  const handleOpenDocument = (doc: PatternDocument) => {
    setShowWizard(false);
    openDocument(doc);
  };

  if (activeDocument) {
    return <EditorWorkspace />;
  }

  if (showWizard) {
    return (
      <NewProjectWizard
        onCancel={() => setShowWizard(false)}
        onCreateDocument={handleOpenDocument}
      />
    );
  }

  return (
    <HomeView
      onStartWizard={() => setShowWizard(true)}
      onOpenDocument={handleOpenDocument}
    />
  );
};

export default App;
