import { Component, type ReactNode } from "react";
import { ErrorState } from "@/components/ErrorState";

interface ChunkErrorBoundaryProps {
  children: ReactNode;
  /** Test/embedding hook; defaults to a full page reload. */
  onReload?: () => void;
}

interface ChunkErrorBoundaryState {
  hasError: boolean;
}

/**
 * Catches lazy chunk load failures and offers a recovery action.
 *
 * React.lazy caches a rejected import promise, so resetting this boundary alone
 * rethrows the same error. A reload re-fetches the current HTML and chunk URLs,
 * which is the only reliable recovery.
 */
export class ChunkErrorBoundary extends Component<
  ChunkErrorBoundaryProps,
  ChunkErrorBoundaryState
> {
  state: ChunkErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ChunkErrorBoundaryState {
    return { hasError: true };
  }

  handleRetry = () => {
    if (this.props.onReload) {
      this.props.onReload();
      return;
    }
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <ErrorState message="Gagal memuat halaman" onRetry={this.handleRetry} />
      );
    }
    return this.props.children;
  }
}
