import type { ReactNode } from "react";
import type { AnimationStep, ComplexityInfo, CodeConfig } from "@/types";
import type { IconName } from "@/shared/lib/iconMap";
import type { StatusConfig } from "./statusConfig";
import type { VisualizationActionHandler } from "@/modules/core/visualization/types";
import type { RealWorldStory } from "./realWorldStory";

/** 哪些 link.status 變化時要播放邊動畫（由演算法 config 選填） */
interface LinkAnimConfig {
  /** 這些 status 觸發動畫並阻塞 step 推進 */
  animateOn: string[];
  /** 這些 status 直接換色（step 推進後 re-render 自動套用，不阻塞）；僅作為文件語義 */
  directOn?: string[];
}

export const DEFAULT_LINK_ANIM_CONFIG: LinkAnimConfig = {
  animateOn: [],
};

export type {
  PythonInput,
  PythonDemo,
  GraphSimNode,
  GraphSimEdge,
  GraphOutputData,
  QueueCardOutputData,
  MazeCell,
  MazeOutputData,
  FloodFillOutputData,
} from "./pythonDemo";

export type {
  StoryVideo,
  StoryResourceType,
  StoryResource,
  InteractiveGameType,
  InteractiveGame,
  RealWorldStory,
} from "./realWorldStory";

export interface ProblemReference {
  id: string | number;
  title: string;
  concept: string;
  difficulty: "Easy" | "Medium" | "Hard";
  url: string;
}

interface IntroductionReference {
  key: string;
}

export interface IntroductionSection {
  heading: string;
  content?: string;
  items?: string[];
  icon?: IconName;
}

export type IntroductionContent = string | IntroductionReference;

export type AlgorithmViewMode =
  | "graph"
  | "grid"
  | "longest_lte"
  | "shortest_gte"
  | "two_sum"
  | "remove_duplicates"
  | "bit_ops"
  | "single_bit"
  | "xor_swap"
  | "lowbit"
  | "count_bits"
  | "subsets";
/** Sliding window run payload mode (matches ActionBar options). */
export type SlidingWindowMode = "longest_lte" | "shortest_gte";
/** Two pointers run payload mode: opposite-direction vs same-direction. */
export type TwoPointersMode = "two_sum" | "remove_duplicates";
/**
 * Bit manipulation run payload mode: bitwise ops, single-bit ops, XOR swap,
 * lowbit (a & -a), n & (n - 1) bit count, subset enumeration.
 */
export type BitManipulationMode =
  | "bit_ops"
  | "single_bit"
  | "xor_swap"
  | "lowbit"
  | "count_bits"
  | "subsets";

export type RunParams =
  | { type: "sorting" }
  | { type: "searching"; searchValue: number }
  | { type: "prefixSum"; range?: [number, number] }
  | { type: "slidingWindow"; mode: SlidingWindowMode; targetSum: number }
  | { type: "twoPointers"; mode: TwoPointersMode; target?: number }
  | {
      type: "bitManipulation";
      mode: BitManipulationMode;
      a?: number;
      b?: number;
      op?: "AND" | "OR" | "XOR" | "NOT" | "SHL" | "SHR";
      k?: number;
      singleOp?: "SET" | "TEST" | "CLEAR" | "TOGGLE";
      n?: number;
      items?: number[];
      target?: number;
    }
  | {
      type: "bfsDfs";
      mode: "graph" | "grid";
      startNode?: string;
      endNode?: string;
      rows?: number;
      cols?: number;
    }
  | {
      type: "dijkstra";
      mode: "graph";
      startNode?: string;
      endNode?: string;
      isDirected: boolean;
    }
  | { type: "knapsack"; capacity: number }
  | { type: "lcs"; textA: string; textB: string }
  | { type: "factorial"; n: number }
  | { type: "nQueens"; nQueensCount: number }
  | { type: "fibonacciDP"; n: number }
  | { type: "fibonacciRecursive"; n: number };

// ActionBarProps below is a heterogeneous registry union: every data-structure/
// algorithm module renders its own ActionBar with its own params/payload shape
// through the single `renderActionBar` slot on LevelImplementationConfig (see
// below). The `any`s here are the deliberate type-erasure points for that —
// each module's concrete component narrows them back via its own local types.
interface BaseActionBarProps {
  onLoadData: (data: string) => void;
  onResetData: () => void;
  onRandomData: (params?: any) => void;
  onMaxNodesChange?: (count: number) => void;
  disabled?: boolean;
  maxNodes?: number;
}

export interface DSActionBarProps extends BaseActionBarProps {
  onAddNode: (value: number, mode: string, index?: number) => void;
  onDeleteNode: (mode: string, index?: number) => void;
  onSearchNode: (value: number, mode?: string) => void;
  onPeek?: () => void;
  onTailModeChange?: (hasTail: boolean) => void;
  onListModeChange?: (mode: "singly" | "doubly") => void;
  hasTailMode?: boolean;
  listMode?: "singly" | "doubly";
  onGraphAction?: (action: string, payload: any) => void;
  onCustomAction?: (action: string, payload: any) => void;
  isDirected?: boolean;
  onIsDirectedChange?: (val: boolean) => void;
}

export interface AlgoActionBarProps extends BaseActionBarProps {
  onRun: (params?: RunParams) => void;
  viewMode?: AlgorithmViewMode;
  onViewModeChange?: (mode: AlgorithmViewMode) => void;
  currentData?: any;
  isDirected?: boolean;
  onIsDirectedChange?: (val: boolean) => void;
}

export type ActionBarProps = DSActionBarProps | AlgoActionBarProps;

// LevelImplementationConfig is likewise a heterogeneous registry: every
// module's `data`/`action`/`config` types differ (e.g. LinkedList's
// ListNodeData[] vs BST's BSTInputItem[]), but they're all dispatched through
// one ImplementationMap keyed by string id. The `any`s below are the
// deliberate type-erasure points for that dispatch — this is the standard
// TypeScript escape hatch for a plugin/strategy registry; concrete modules
// keep their own properly-typed `create*AnimationSteps` internally and are
// only erased at the point they're assigned into this shared config shape.
export interface LevelImplementationConfig {
  id: ImplementationId;
  type: "algorithm" | "dataStructure";
  name: string;
  categoryName: string;
  description: string;
  i18nNamespace?: string;
  codeConfig: CodeConfig; // 結構化代碼配置（必填）
  complexity: ComplexityInfo;
  introduction: IntroductionContent;
  defaultData: any;
  createAnimationSteps: (
    data: any,
    action?: any,
    config?: any,
  ) => AnimationStep[];
  relatedProblems?: ProblemReference[];
  realWorldStories?: RealWorldStory[];
  statusConfig?: StatusConfig;
  getCodeConfig?: (payload?: any) => CodeConfig;
  /** 最大資料筆數。undefined = 真的不限制（由 viewBox 自動縮放）。 */
  maxNodes?: number;
  /** 虛擬碼是否有容量檢查：有的話達到 maxNodes 仍會播放步驟（亮起檢查行並 toast），否則直接 toast 擋下。 */
  hasCapacityGuard?: boolean;
  /** 虛擬碼自己處理空資料（有空檢查，或空資料時走原本的找不到流程）：delete／peek 空資料仍會播放步驟，不被通用 toast 攔下。 */
  hasEmptyGuard?: boolean;
  /** ActionBar 的預設視圖模式，切換關卡時用來初始化 viewMode state。 */
  defaultViewMode?: AlgorithmViewMode;
  /** 是否預設為有向圖（無 ActionBar toggle 時使用）。 */
  defaultIsDirected?: boolean;
  /** 圖邊狀態變化時是否觸發 animateLink；未設定則使用 DEFAULT_LINK_ANIM_CONFIG */
  linkAnimConfig?: LinkAnimConfig;
  renderActionBar?: (props: ActionBarProps) => ReactNode;
  /** 可選的 action 處理器（Strategy 模式），用於 useVisualizationLogic 薄殼委派 */
  actionHandler?: VisualizationActionHandler<any>;
}

type ImplementationId =
  | "array"
  | "linkedlist"
  | "stack"
  | "queue"
  | "tree"
  | "binarytree"
  | "bst"
  | "graph"
  | "heap"
  | "trie"
  | "bubblesort"
  | "selectionsort"
  | "insertionsort"
  | "mergesort"
  | "quicksort"
  | "binarysearch"
  | "linearsearch"
  | "bfs"
  | "dfs"
  | "dijkstra"
  | "prefixsum"
  | "slidingwindow"
  | "twopointers"
  | "bitmanipulation"
  | "fibonacciDP"
  | "fibonacciRecursive"
  | "knapsack"
  | "lcs"
  | "n-queens"
  | "avl-tree"
  | "topological-sort"
  | "factorial";

export type ImplementationMap = Record<string, LevelImplementationConfig>;
