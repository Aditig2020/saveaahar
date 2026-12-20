import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CountUp } from "../components/CountUp";
import { createControl } from "../components/city/control";
import { LiveCity } from "../components/city/LiveCity";
import { useAutoReveal } from "../hooks/useReveal";
import { I18nProvider } from "../i18n";
import { chooseHeroMode, motionAllowed } from "../lib/motion";

// The 3D scene must never run in jsdom; if anything tries, this throws and the fallback must take over.
vi.mock("../components/city/cityScene", () => ({
  createCityScene: () => {
    throw new Error("no WebGL in tests");
  },
}));

class FakeIO {
  static all: FakeIO[] = [];
  els: Element[] = [];
  constructor(private cb: IntersectionObserverCallback) {
    FakeIO.all.push(this);
  }
  observe(el: Element) {
    this.els.push(el);
  }
  unobserve(el: Element) {
    this.els = this.els.filter((e) => e !== el);
  }
  disconnect() {
    this.els = [];
  }
  fire() {
    const entries = this.els.map((target) => ({ target, isIntersecting: true }) as unknown as IntersectionObserverEntry);
    this.cb(entries, this as unknown as IntersectionObserver);
  }
}

/** Pretend to be a browser that allows motion. */
function allowMotion() {
  FakeIO.all = [];
  vi.stubGlobal("IntersectionObserver", FakeIO);
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("motion-ok");
});

describe("hero mode", () => {
  it("is static whenever motion is off, without probing WebGL", () => {
    const webgl = vi.fn(() => true);
    expect(chooseHeroMode({ motion: false, webgl })).toBe("static");
    expect(webgl).not.toHaveBeenCalled();
  });

  it("is 3D only with motion and WebGL", () => {
    expect(chooseHeroMode({ motion: true, webgl: () => true })).toBe("3d");
    expect(chooseHeroMode({ motion: true, webgl: () => false })).toBe("static");
    expect(chooseHeroMode({ motion: true, saveData: true, webgl: () => true })).toBe("static");
  });

  it("treats jsdom (no IntersectionObserver, no matchMedia) as motion off", () => {
    expect(motionAllowed()).toBe(false);
  });

  it("renders the still drawing and a readable description in tests", () => {
    const { container } = render(
      <I18nProvider>
        <LiveCity ctl={createControl()} />
      </I18nProvider>,
    );
    const fig = container.querySelector("figure.city");
    expect(fig).toHaveAttribute("data-mode", "static");
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.querySelector("svg.city-still")).not.toBeNull();
    // The drawing shows sample pickups (saffron), shelters (blue) and the followed donation.
    expect(container.querySelectorAll("svg.city-still .cs-wait")).toHaveLength(4);
    expect(container.querySelectorAll("svg.city-still .cs-shelter")).toHaveLength(6);
    expect(screen.getByText(/illustrated neighbourhood/i)).toBeInTheDocument();
  });

  it("falls back to the drawing when the 3D chunk fails", async () => {
    const { container } = render(
      <I18nProvider>
        <LiveCity ctl={createControl()} initialMode="3d" />
      </I18nProvider>,
    );
    await vi.waitFor(() => expect(container.querySelector("figure.city")).toHaveAttribute("data-mode", "static"));
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.querySelector("svg.city-still")).not.toBeNull();
  });
});

describe("count-up", () => {
  const fmt = (n: number) => `≈ ${n.toLocaleString("en-IN")} kg`;

  it("shows the exact final value at once when motion is off", () => {
    render(<CountUp value={1236} format={fmt} />);
    expect(screen.getByText("≈ 1,236 kg")).toBeInTheDocument();
  });

  it("counts up when seen and ends on the exact formatted value", () => {
    allowMotion();
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal("cancelAnimationFrame", () => undefined);
    vi.spyOn(performance, "now").mockReturnValue(0);

    const { container } = render(<CountUp value={1236} format={fmt} durationMs={1000} />);
    // Before it's seen: the visible number starts at 0, screen readers already get the final value.
    expect(container.querySelector('[aria-hidden="true"]')).toHaveTextContent("≈ 0 kg");
    expect(container.querySelector(".sr-only")).toHaveTextContent("≈ 1,236 kg");

    act(() => FakeIO.all.forEach((io) => io.fire()));
    act(() => frames.shift()?.(500));
    const mid = container.querySelector('[aria-hidden="true"]')?.textContent ?? "";
    expect(mid).not.toBe("≈ 1,236 kg");
    expect(mid).not.toBe("≈ 0 kg");

    act(() => frames.shift()?.(1000));
    expect(container.textContent).toBe("≈ 1,236 kg");
    expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
  });
});

function Revealed() {
  useAutoReveal();
  return (
    <ul data-reveal="stagger">
      <li>One</li>
      <li>Two</li>
    </ul>
  );
}

describe("reveal", () => {
  it("does nothing when motion is off, so content stays visible", () => {
    const { container } = render(<Revealed />);
    expect(document.documentElement).not.toHaveClass("motion-ok");
    expect(container.querySelector("[data-reveal]")).not.toHaveAttribute("data-in");
  });

  it("marks elements as in view once they intersect", () => {
    allowMotion();
    const { container } = render(<Revealed />);
    expect(document.documentElement).toHaveClass("motion-ok");
    const list = container.querySelector("[data-reveal]");
    expect(list).not.toHaveAttribute("data-in");
    act(() => FakeIO.all.forEach((io) => io.fire()));
    expect(list).toHaveAttribute("data-in");
  });
});
