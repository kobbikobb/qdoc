import { Component, type ReactNode } from "react";
import { TAB_KEY } from "../storage";

// Last-resort fallback. It never touches the saved data; "Reset view" only forgets the active tab.
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  reset = () => {
    try {
      localStorage.removeItem(TAB_KEY);
    } catch {
      // Nothing to reset when storage is unavailable.
    }
    this.setState({ failed: false });
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="mx-auto max-w-xl p-8 font-sans">
        <h1 className="text-xl font-bold">Something went wrong</h1>
        <p className="mt-2 text-gray-700">Your data is still saved in this browser.</p>
        <div className="mt-4 flex gap-3">
          <button onClick={this.reset} className="rounded-md bg-gray-900 px-3 py-1.5 text-white">
            Reset view
          </button>
          <button
            onClick={() => location.reload()}
            className="rounded-md border border-gray-300 px-3 py-1.5"
          >
            Reload
          </button>
        </div>
      </main>
    );
  }
}
