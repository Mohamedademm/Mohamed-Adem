import { Component } from 'react';
import Button from './Button.jsx';

/**
 * Garde-fou par route publique : une erreur de rendu n'efface pas tout le site.
 * Message neutre bilingue (aucun detail technique expose). `resetKey` (ex. le
 * chemin) remet l'etat a zero quand on change de route.
 */
export default class RouteErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(prev) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const fr = this.props.lang !== 'en';
    return (
      <div role="alert" className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        <h1 className="font-display text-xl font-bold">{fr ? 'Cette page ne peut pas s’afficher' : 'This page cannot be displayed'}</h1>
        <p className="text-muted">{fr ? 'Une erreur est survenue. Rechargez la page ou revenez à l’accueil.' : 'Something went wrong. Reload the page or go back home.'}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => window.location.reload()}>{fr ? 'Recharger la page' : 'Reload the page'}</Button>
          {/* Lien ordinaire : un chargement complet repart d'un etat propre (ex. chunk introuvable). */}
          <Button href={fr ? '/fr/' : '/en/'} variant="secondary">{fr ? 'Retour à l’accueil' : 'Back to home'}</Button>
        </div>
      </div>
    );
  }
}
