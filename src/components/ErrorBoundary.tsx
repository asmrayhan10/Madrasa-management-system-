import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught application error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let friendly = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error && parsed?.path) {
          friendly = `${parsed.operationType?.toUpperCase() ?? 'OP'} ${parsed.path}: ${parsed.error}`;
        }
      } catch {
        // Not structured JSON; keep original message
      }

      return (
        <div className="min-h-screen bg-[#F6F8F7] flex items-center justify-center p-6">
          <div className="w-full max-w-lg bg-white border border-[#DCE3DF] rounded-xl p-8">
            <h1 className="text-xl font-semibold text-[#111C18]">
              একটি ত্রুটি ঘটেছে · Application Error
            </h1>
            <p className="mt-3 text-sm text-[#4B6159] leading-relaxed break-words">
              {friendly || 'Unexpected error occurred while rendering the workspace.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg transition-colors whitespace-nowrap"
            >
              পুনরায় লোড করুন · Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
