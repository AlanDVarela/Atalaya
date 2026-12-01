import { Component, type ErrorInfo, type ReactNode } from 'react';

/** Si algo falla al dibujar, se muestra un aviso genérico: nunca la traza técnica ni datos de la persona. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false };
  static getDerivedStateFromError() { return { fallo: true }; }
  componentDidCatch(_e: Error, _i: ErrorInfo) { /* el detalle técnico no se muestra ni se guarda en el navegador */ }
  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <div role="alert" className="grid min-h-screen place-items-center bg-bg p-6 text-center">
        <div className="max-w-sm">
          <h1 className="text-[22px] font-semibold">Algo salió mal</h1>
          <p className="mt-2 text-[14px] text-ink-2">Ocurrió un error inesperado. Tu información no se perdió. Recarga la página; si sigue pasando, repórtalo en Ajustes → Ayuda y soporte.</p>
          <button onClick={() => window.location.assign('/panel')} className="mt-5 min-h-10 rounded-lg bg-primary px-4 text-[14px] font-medium text-white">Volver al inicio</button>
        </div>
      </div>
    );
  }
}
