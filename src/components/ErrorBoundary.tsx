import { Component, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { downloadFile } from "@/lib/clipboard";
import { STORAGE_KEY } from "@/store/store";

/** Keeps a rendering bug from taking the whole app (and access to your data) down. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="card mx-auto max-w-lg p-6 text-center">
        <h1 className="font-display text-xl">This screen hit a problem</h1>
        <p className="mt-2 text-sm text-muted">
          Your library is still in this browser. Download a raw copy to be safe, then try another screen.
        </p>
        <p className="mt-2 font-mono text-xs break-words text-danger">{this.state.error.message}</p>
        <div className="mt-4 flex justify-center gap-2">
          <Button
            onClick={() => {
              const raw = localStorage.getItem(STORAGE_KEY);
              if (raw) downloadFile("storyrelay-raw-data.json", raw, "application/json");
            }}
          >
            Download raw data
          </Button>
          <Button variant="primary" onClick={() => this.setState({ error: null })}>
            Try again
          </Button>
        </div>
      </div>
    );
  }
}
