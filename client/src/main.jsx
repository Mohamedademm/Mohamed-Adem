import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/base.css';
import App from './App.jsx';

const el = document.getElementById('root');
const app = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);

// Pages prerendues (T6.1) : on hydrate le HTML existant. Le 404 est servi pour n'importe quel chemin : son HTML ne
// correspond pas a la route reelle, donc rendu client complet (data-hydrate="0"). Sans HTML (dev, repli SPA) : createRoot.
if (el.hasChildNodes() && el.dataset.hydrate !== '0') hydrateRoot(el, app);
else createRoot(el).render(app);
