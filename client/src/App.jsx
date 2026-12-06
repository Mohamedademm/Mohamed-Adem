import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';

// Page de demonstration chargee a la demande : GSAP et le design system restent hors du bundle initial.
const DesignDemo = lazy(() => import('./pages/DesignDemo.jsx'));

function Home() {
  return <main />;
}

function NotFound() {
  return (
    <main>
      <h1>404</h1>
      <p>Page introuvable.</p>
    </main>
  );
}

export default function App() {
  return (
    <Suspense fallback={<main aria-busy="true" />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/design" element={<DesignDemo />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
