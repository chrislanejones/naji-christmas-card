import { Component, type ReactNode } from "react";

/** For extras nobody would miss: if one can't load, it is left out and the card carries on. */
export class Quiet extends Component<{ children: ReactNode; onGone?: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onGone?.();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
