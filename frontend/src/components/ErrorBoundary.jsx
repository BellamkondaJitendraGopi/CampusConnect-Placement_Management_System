import React, { Component } from 'react';

const haveResetKeysChanged = (prevKeys = [], nextKeys = []) => {
  if (prevKeys.length !== nextKeys.length) {
    return true;
  }
  return prevKeys.some((item, index) => !Object.is(item, nextKeys[index]));
};

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    if (typeof this.props.onError === 'function') {
      this.props.onError(error, errorInfo);
    }
  }

  componentDidUpdate(prevProps) {
    if (
      this.state.hasError &&
      this.props.resetKeys &&
      haveResetKeysChanged(prevProps.resetKeys, this.props.resetKeys)
    ) {
      this.reset();
    }
  }

  reset = () => {
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
    this.setState({ hasError: false, error: null });
  };

  reloadPage = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      const errorMessage =
        typeof this.state.error === 'string'
          ? this.state.error
          : this.state.error?.message || 'An unexpected error occurred.';

      if (typeof this.props.fallback === 'function') {
        return this.props.fallback({
          error: this.state.error,
          errorMessage,
          reset: this.reset,
        });
      }

      return (
        <div role="alert" className="cc-card p-5 text-center text-danger">
          <h4 className="fw-bold mb-3">Something went wrong</h4>
          <p className="text-muted mb-4">{errorMessage}</p>
          <div className="d-flex justify-content-center gap-2 flex-wrap">
            <button
              type="button"
              className="btn cc-btn-primary px-4 py-2"
              onClick={this.reset}
            >
              Try Again
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary px-4 py-2"
              onClick={this.reloadPage}
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;