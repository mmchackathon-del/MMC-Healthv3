import { Component, type ErrorInfo, type ReactNode } from 'react';
import { MapPin } from 'lucide-react';

interface Props {
  title: string;
  body: string;
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class MapErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Fallback UI handles map rendering failures gracefully without breaking the directory list.
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="rounded-xl border border-border bg-surface p-6 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface-subtle text-ink-muted">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </span>
          <h3 className="mt-3 text-base font-semibold text-ink">{this.props.title}</h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-ink-muted">
            {this.props.body}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
