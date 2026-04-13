import { Component, type ErrorInfo, type ReactNode } from 'react';
import OfflineFallback from './OfflineFallback';

interface Props {
  children?: ReactNode;
  moduleName?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
    
    // Detect chunk load errors
    const isChunkError = error.name === 'ChunkLoadError' || 
                        error.message.includes('Failed to fetch dynamically imported module') ||
                        error.message.includes('Loading chunk');

    if (isChunkError) {
      console.warn('Detectado erro de carregamento de módulo. O app pode estar offline ou uma nova versão foi implantada.');
    }
  }

  public render() {
    if (this.state.hasError) {
      return <OfflineFallback moduleName={this.props.moduleName} error={this.state.error} />;
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
