import { useState, useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import styles from "./LearningDashboard.module.scss";

import ProgressStatsDialog from "./components/ProgressStatsDialog/ProgressStatsDialog";
import CategoryFilter from "./components/CategoryFilter/CategoryFilter";
import GraphContainer from "./components/GraphContainer/GraphContainer";
import LevelNode from "./components/LevelNode/LevelNode";
import {
  getLevelNodeVisualState,
  getPathStatus,
} from "./components/LevelNode/levelNodeState";
import PortalNode from "./components/PortalNode/PortalNode";
import PathConnection from "./components/PathConnection/PathConnection";
import LevelDialog from "./components/LevelDialog/LevelDialog";
import MapLegend from "./components/MapLegend";
import Button from "@/shared/components/Button";
import Sidebar from "@/shared/components/Sidebar";
import { toast } from "@/shared/components/Toast";
import { ZoomDisableProvider, useZoomDisable } from "./context/ZoomDisableContext";


// 資料導入
import {
  getAllLevels,
  getEffectivePrerequisiteInfo,
  getPortalTargetCategory,
  isLevelUnlocked,
  isPortalUnlocked,
} from "@/services/LevelService";
import {
  getCategories,
  updateCategoryUnlocks,
} from "@/services/CategoryService";
import {
  INITIAL_USER_PROGRESS,
  fetchMyProgress,
  mergeApiProgress,
} from "@/services/ProgressService";
import {
  getLevelProgress,
  getRecommendedLevelId,
  calculateOverallProgress,
  calculateCategoryProgress,
  isProgressTrackableLevel,
  startLevel,
} from "@/services/ProgressService";
import {
  calculateNodePosition,
  calculateGraphNodePosition,
} from "./components/GraphContainer/utils/positionCalculator";
import {
  computeAllUnlockStatus,
  filterLevelsByCategory,
} from "./utils/graphUtils";
import { useGraphValidation } from "./hooks/useGraphValidation";
import type { Level, UserProgress } from "@/types";
import type { CategoryType } from "@/types";
import { useTranslation } from "react-i18next";
import { useAuth } from '@/shared/contexts/AuthContext';
import { useAuthGuard } from '@/shared/hooks/useAuthGuard';
import { useLocation } from 'react-router-dom';

function LearningDashboardInner() {
  const { t } = useTranslation('dashboard');
  const tRef = useRef(t);
  const { disableZoom, enableZoom } = useZoomDisable();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, isLoading } = useAuth();
  const authGuard = useAuthGuard();

  // State
  const [userProgress, setUserProgress] = useState<UserProgress>(
    INITIAL_USER_PROGRESS
  );

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  // 鏡頭要等進度到了才定位，否則建議節點還沒算出來
  const [isProgressReady, setIsProgressReady] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      setUserProgress(INITIAL_USER_PROGRESS);
      setIsProgressReady(true);
      return;
    }
    fetchMyProgress()
      .then((apiProgress) => {
        setUserProgress((prev) => mergeApiProgress(prev, apiProgress));
      })
      .catch(() => {
        toast.error(tRef.current('errors.progressLoadFailed', '進度載入失敗，請重新整理頁面'));
      })
      .finally(() => {
        setIsProgressReady(true);
      });
  }, [isLoading, isAuthenticated, location.key]);
  const [selectedLevel, setSelectedLevel] = useState<Level | null>(null);
  const [isProgressDialogOpen, setIsProgressDialogOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<CategoryType>(
    (searchParams.get("category") as CategoryType) || "data-structures",
  );
  const [hasAutoOpened, setHasAutoOpened] = useState(false);
  // 網址的 levelId 開啟 dialog 後會被清掉，先記下來給初始鏡頭用
  const [linkedLevelId] = useState(() => searchParams.get("levelId"));
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 從統一配置獲取所有關卡
  const allLevels = getAllLevels();

  const graphValidation = useGraphValidation(allLevels);
  useEffect(() => {
    if (import.meta.env.DEV && !graphValidation.isValid) {
      console.error(`[LearningDashboard] ${graphValidation.error}`);
    }
  }, [graphValidation.isValid, graphValidation.error]);

  // 取得 Categories（包含解鎖狀態）
  const categories = getCategories();

  // 計算每個 Category 的 Level 數量
  const levelCounts = Object.fromEntries(
    categories.map((c) => [
      c.id,
      allLevels.filter(
        (level) =>
          level.category === c.id && isProgressTrackableLevel(level),
      ).length,
    ]),
  ) as Partial<Record<CategoryType, number>>;

  // 建立分類顏色對照表
  const categoryColors = Object.fromEntries(
    categories.map((c) => [c.id, c.colorTheme])
  ) as Record<string, string>;

  // 計算解鎖狀態
  const levelsWithUnlockStatus = computeAllUnlockStatus(
    allLevels,
    userProgress
  );

  // 過濾關卡（按分類）
  const filteredLevels = filterLevelsByCategory(
    levelsWithUnlockStatus,
    activeCategory
  );

  // 全圖唯一的建議節點，只在目前分類內挑
  const recommendedLevelId = getRecommendedLevelId(filteredLevels, userProgress);

  // 從網址指定關卡進來時，鏡頭對準那一關
  const focusLevelId = filteredLevels.some((level) => level.id === linkedLevelId)
    ? linkedLevelId
    : recommendedLevelId;

  // 使用 ProgressService 計算進度統計
  const { totalLevels, completedLevels, totalStars, earnedStars, completionRate } =
    calculateOverallProgress(allLevels, userProgress);

  const categoryProgress = calculateCategoryProgress(allLevels, userProgress);
  const selectedLevelPrerequisiteInfo = selectedLevel
    ? getEffectivePrerequisiteInfo(selectedLevel)
    : undefined;
  // 和節點用同一套判斷：練習通過後不再鎖定
  const isSelectedLevelPracticeLocked = selectedLevel
    ? getLevelNodeVisualState(
        selectedLevel,
        userProgress.levels[selectedLevel.id],
        !isLevelUnlocked(selectedLevel, userProgress),
      ).practiceLocked
    : false;

  // 更新 URL 參數
  useEffect(() => {
    setSearchParams({ category: activeCategory });
  }, [activeCategory, setSearchParams]);

  // Boss Level 自動解鎖邏輯
  useEffect(() => {
    const updatedProgress = updateCategoryUnlocks(userProgress);

    // 比較 categoryUnlocks 是否有變化
    const hasChanges = JSON.stringify(updatedProgress.categoryUnlocks) !==
      JSON.stringify(userProgress.categoryUnlocks);

    if (hasChanges) {
      setUserProgress(updatedProgress);

      // 找出新解鎖的 Category
      const newlyUnlockedCategories = Object.entries(
        updatedProgress.categoryUnlocks,
      )
        .filter(
          ([id, unlocked]) =>
            unlocked && !userProgress.categoryUnlocks[id as CategoryType],
        )
        .map(([id]) => id as CategoryType);

      if (newlyUnlockedCategories.length > 0) {
        const categoryName = t(`categories.${newlyUnlockedCategories[0].replace(/-/g, '_')}.name`);
        setToastMessage(t("toast.categoryUnlocked", { categoryName }));

        // 3 秒後自動消失
        setTimeout(() => setToastMessage(null), 3000);
      }
    }
  }, [userProgress]); // 監聽整個 userProgress

  // 統一的關卡導航函數
  const navigateToLevel = (
    levelId: string,
    targetCategory?: CategoryType,
    shouldOpenDialog: boolean = true
  ) => {
    const targetLevel = levelsWithUnlockStatus.find(
      (level) => level.id === levelId
    );

    if (!targetLevel) {
      console.warn(`Level "${levelId}" not found.`);
      return;
    }

    if (!targetLevel.isDeveloped) {
      console.warn(`Level "${levelId}" is not developed yet.`);
      return;
    }

    // 1. 切換到目標分類（如果提供）
    if (targetCategory) {
      setActiveCategory(targetCategory);
    }

    // 2. 延遲打開 dialog，鏡頭由 GraphContainer 的 focusLevelId 定位
    setTimeout(() => {
      if (shouldOpenDialog) {
        setSelectedLevel(targetLevel);
      }
    }, 300);
  };

  // 自動打開指定的 Level Dialog（從 URL 參數讀取 levelId）
  useEffect(() => {
    const levelId = searchParams.get("levelId");

    // 只在第一次載入時自動打開，避免重複觸發
    if (levelId && !hasAutoOpened) {
      navigateToLevel(levelId);
      setHasAutoOpened(true);

      // 清除 URL 參數，避免刷新頁面時重複打開
      const newParams = new URLSearchParams(searchParams);
      newParams.delete("levelId");
      setSearchParams(newParams);
    }
  }, [searchParams, levelsWithUnlockStatus, hasAutoOpened, setSearchParams]);

  // 處理關卡點擊（只有已開發的功能才能點擊）
  const handleLevelClick = (level: Level) => {
    if (!level.isDeveloped) {
      toast.warning(t("levelUnavailable.undeveloped"));
      return;
    }
    setSelectedLevel(level);
  };

  // 跳轉到 Tutorial Page
  const handleStartTutorial = () => {
    if (selectedLevel) {
      navigate(`/tutorial/${selectedLevel.category}/${selectedLevel.id}`);
    }
  };

  // 跳轉到 Practice Page
  const handleStartPractice = () => {
    if (!authGuard()) return;
    if (selectedLevel) {
      // 使用 ProgressService 更新關卡狀態為「進行中」
      const updatedProgress = startLevel(selectedLevel.id, userProgress);
      setUserProgress(updatedProgress);

      navigate(`/practice/${selectedLevel.category}/${selectedLevel.id}`);
    }
  };

  // 側邊栏狀態
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // 任何 overlay 開啟時停用 zoom
  useEffect(() => {
    if (isProgressDialogOpen || isSidebarOpen || !!selectedLevel) {
      disableZoom();
    } else {
      enableZoom();
    }
  }, [isProgressDialogOpen, isSidebarOpen, selectedLevel, disableZoom, enableZoom]);

  return (
    <div className={styles.dashboard}>
      <div
        className={styles.categoryAmbient}
        style={{ "--category-color": categoryColors[activeCategory] } as CSSProperties}
        aria-hidden="true"
      />

      {/* 全屏垂直關卡地圖 */}
      {/* 換分類時重新掛載，鏡頭才會重新定位 */}
      <GraphContainer
        key={activeCategory}
        levels={filteredLevels}
        userProgress={userProgress}
        focusLevelId={focusLevelId}
        isProgressReady={isProgressReady}
      >
        {(level, _index, position, containerWidth) => {
          // 根據 prerequisites 繪製連線
          const prereqIds = level.prerequisites?.levelIds || [];
          const prereqType = level.prerequisites?.type || "AND";
          const isPortal = level.pathMetadata?.pathType === "portal";
          // 連線顏色跟著目標節點的練習半環
          const pathStatus = getPathStatus(
            getLevelNodeVisualState(
              level,
              userProgress.levels[level.id],
              !level.isUnlocked,
            ),
          );

          // 使用 LevelService 檢查 Portal 解鎖狀態
          const portalUnlocked =
            isPortal && isPortalUnlocked(level.id, userProgress);

          // Portal Node 點擊處理：直接跳轉到目標分類
          const handlePortalClick = () => {
            if (portalUnlocked) {
              const targetCategory = getPortalTargetCategory(level.id);
              if (targetCategory) {
                setActiveCategory(targetCategory);
              }
            }
          };

          return (
            <>
              {/* 路徑連接線 - 從每個前置關卡到當前關卡 */}
              {prereqIds.map((prereqId, prereqIndex) => {
                const prereqLevel = filteredLevels.find(
                  (l) => l.id === prereqId,
                );
                if (!prereqLevel) return null;

                const fromPosition = prereqLevel.graphPosition
                  ? calculateGraphNodePosition(prereqLevel, filteredLevels)
                  : calculateNodePosition(
                      filteredLevels.indexOf(prereqLevel),
                      filteredLevels.length,
                    );

                return (
                  <PathConnection
                    key={`${prereqId}-${level.id}`}
                    fromNode={fromPosition}
                    toNode={position}
                    status={pathStatus}
                    containerWidth={containerWidth}
                    connectionType={prereqType}
                    branchLabel={
                      prereqIndex === 0 && level.pathMetadata?.branchLabelKey
                        ? t(
                            `branch_labels.${level.pathMetadata.branchLabelKey}`,
                          )
                        : undefined
                    }
                    labelColor={
                      prereqIndex === 0
                        ? categoryColors[level.category]
                        : undefined
                    }
                  />
                );
              })}

              {/* 節點渲染：Portal Node 或 Level Node */}
              {isPortal ? (
                <PortalNode
                  targetCategory={
                    level.pathMetadata?.targetCategory || "data-structures"
                  }
                  targetCategoryName={t(
                    `categories.${(level.pathMetadata?.targetCategory || "data-structures").replace(/-/g, "_")}.name`,
                  )}
                  isUnlocked={level.isUnlocked}
                  position={position}
                  onClick={handlePortalClick}
                />
              ) : (
                <LevelNode
                  level={level}
                  progress={userProgress.levels[level.id]}
                  isPracticeLocked={!level.isUnlocked}
                  isRecommended={level.id === recommendedLevelId}
                  position={position}
                  onClick={() => handleLevelClick(level)}
                  isBossLevel={level.pathMetadata?.pathType === "boss"}
                  pathMetadata={level.pathMetadata}
                  categoryColor={categoryColors[level.category]}
                />
              )}
            </>
          );
        }}
      </GraphContainer>

      <MapLegend />

      {/* 浮動控制面板（右上角） */}
      <div className={styles.floatingControls}>
        <Button
          variant="glow"
          size="md"
          onClick={() => setIsSidebarOpen(true)}
          icon="filter"
        >
          {t("floatingControls.filter_categories")}
        </Button>
        {isAuthenticated && (
          <Button
            variant="glow"
            size="md"
            onClick={() => setIsProgressDialogOpen(true)}
            icon="chalkboard-user"
          >
            {t("floatingControls.learning_progress")}
          </Button>
        )}
      </div>

      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        title={t("sidebar.title")}
        aria-label={t("sidebar.ariaLabel")}
      >
        <CategoryFilter
          categories={categories}
          activeCategory={activeCategory}
          levelCounts={levelCounts}
          onCategoryChange={(category) => {
            setActiveCategory(category);
            setIsSidebarOpen(false);
          }}
        />
      </Sidebar>

      {/* 進度統計彈窗 */}
      <ProgressStatsDialog
        isOpen={isProgressDialogOpen}
        onClose={() => setIsProgressDialogOpen(false)}
        totalLevels={totalLevels}
        completedLevels={completedLevels}
        totalStars={totalStars}
        earnedStars={earnedStars}
        completionRate={completionRate}
        categoryProgress={categoryProgress}
      />

      {/* 關卡詳細資訊彈窗 */}
      {selectedLevel && (
        <LevelDialog
          level={selectedLevel}
          isOpen={!!selectedLevel}
          onClose={() => setSelectedLevel(null)}
          onStartTutorial={handleStartTutorial}
          onStartPractice={handleStartPractice}
          userProgress={getLevelProgress(selectedLevel.id, userProgress)}
          tutorialLocked={false}
          practiceLocked={isSelectedLevelPracticeLocked}
          prerequisiteInfo={selectedLevelPrerequisiteInfo}
        />
      )}

      {/* Toast 提示 */}
      {toastMessage && <div className={styles.toast}>{toastMessage}</div>}
    </div>
  );
}

function LearningDashboard() {
  return (
    <ZoomDisableProvider>
      <LearningDashboardInner />
    </ZoomDisableProvider>
  );
}

export default LearningDashboard;
