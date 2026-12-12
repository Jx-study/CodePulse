import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GraphContainer from "./GraphContainer";
import type { Level, UserProgress } from "@/types";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/pages/LearningDashboard/context/ZoomDisableContext", () => ({
  useZoomDisable: () => ({ isZoomDisabled: false }),
}));

vi.mock("@/shared/components/ZoomControls", () => ({ default: () => null }));

const CONTAINER_HEIGHT = 600;

const levels = [0, 1, 2, 3, 4].map((layer) => ({
  id: `level-${layer}`,
  category: "sorting",
  difficulty: 1,
  isDeveloped: true,
  isUnlocked: true,
  graphPosition: { layer, branch: "center" },
})) as unknown as Level[];

const userProgress = { levels: {} } as unknown as UserProgress;

let root: Root;
let host: HTMLDivElement;

function render(props: { focusLevelId: string; isProgressReady: boolean }) {
  act(() => {
    root.render(
      <GraphContainer levels={levels} userProgress={userProgress} {...props}>
        {() => null}
      </GraphContainer>,
    );
  });
}

const container = () => host.firstElementChild as HTMLElement;

function offsetY(): number {
  const transform = (container().firstElementChild as HTMLElement).style.transform;
  return Number(/translate\([^,]+,\s*(-?[\d.]+)px\)/.exec(transform)?.[1]);
}

function dragBy(dy: number) {
  const fire = (type: string, clientY: number) =>
    act(() => {
      container().dispatchEvent(
        new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 0, clientY }),
      );
    });
  fire("mousedown", 0);
  fire("mousemove", dy);
  fire("mouseup", dy);
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(CONTAINER_HEIGHT);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

describe("GraphContainer camera", () => {
  it("places the camera before progress arrives, then moves once to the recommended level", () => {
    render({ focusLevelId: "level-0", isProgressReady: false });
    const early = offsetY();
    expect(early).not.toBe(0);

    render({ focusLevelId: "level-3", isProgressReady: true });
    const placed = offsetY();
    expect(placed).not.toBe(early);

    render({ focusLevelId: "level-1", isProgressReady: true });
    expect(offsetY()).toBe(placed);
  });

  it("keeps the user's position when progress arrives after a drag", () => {
    render({ focusLevelId: "level-0", isProgressReady: false });
    const early = offsetY();
    dragBy(50);
    const dragged = offsetY();
    expect(dragged).not.toBe(early);

    render({ focusLevelId: "level-3", isProgressReady: true });
    expect(offsetY()).toBe(dragged);
  });

  it("folds native scrolling into the drag offset so the bounds stay correct", () => {
    render({ focusLevelId: "level-2", isProgressReady: true });
    const before = offsetY();

    act(() => {
      container().scrollTop = 40;
      container().dispatchEvent(new Event("scroll"));
    });

    expect(container().scrollTop).toBe(0);
    expect(offsetY()).toBe(before - 40);
  });
});
