import { memo, useMemo, useState, type CSSProperties } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { SongCard } from "./song-card";
import styles from "./drawn-set.css";
import { Drawing, EligibleChart } from "./models/Drawing";
import { SetLabels } from "./tournament-mode/drawing-labels";
import { DrawingProvider, useDrawing } from "./drawing-context";
import { DrawingActions } from "./tournament-mode/drawing-actions";
import { SyncWithPeers } from "./tournament-mode/sync-with-peers";
import { useConfigState } from "./config-state";
import { ErrorFallback } from "./utils/error-fallback";
import { useIntl } from "./hooks/useIntl";
import { eligibleCharts } from "./card-draw";
import { useDrawState } from "./draw-state";

const HUE_STEP = (255 / 8) * 3;
const SPIN_STEPS = 10;
const REEL_HEIGHT = 238;
let hue = Math.floor(Math.random() * 255);

function getRandomGradiant() {
  hue += HUE_STEP;
  return `linear-gradient(hsl(${hue}, var(--drawing-grad-saturation), var(--drawing-grad-lightness)), transparent, transparent)`;
}

interface Props {
  drawing: Drawing;
}

function ChartList({
  slotMachineMode,
  availableCharts,
}: {
  slotMachineMode: boolean;
  availableCharts: EligibleChart[];
}) {
  const { t } = useIntl();
  const charts = useDrawing((d) => d.charts);
  const chartList = (
    <div
      className={slotMachineMode ? styles.casinoChartList : styles.chartList}
    >
      {charts.map((c, idx) =>
        slotMachineMode ? (
          <SpinningReel
            key={c.id}
            chartId={c.id}
            index={idx}
            availableCharts={availableCharts}
          />
        ) : (
          <ChartFromContext key={c.id} chartId={c.id} />
        ),
      )}
    </div>
  );
  if (!slotMachineMode) {
    return chartList;
  }
  return (
    <div className={styles.casinoViewport}>
      <section
        className={styles.casinoCabinet}
        aria-label={t("controls.slotMachineMode")}
        style={
          {
            width: `${charts.length * 202 + 58}px`,
            "--card-count": charts.length,
          } as CSSProperties
        }
      >
        <div className={styles.casinoMarquee}>
          <span>Red Note</span>
          <strong>VEGA 2026</strong>
          <span>Las Vegas</span>
        </div>
        <div className={styles.casinoWindow}>{chartList}</div>
      </section>
    </div>
  );
}

function SpinningReel({
  chartId,
  index,
  availableCharts,
}: {
  chartId: string;
  index: number;
  availableCharts: EligibleChart[];
}) {
  const chart = useDrawing((d) => d.charts.find((c) => c.id === chartId));
  const [stopped, setStopped] = useState(!availableCharts.length);
  const spinCharts = useMemo(() => {
    if (!chart || !availableCharts.length) {
      return [];
    }
    return Array.from({ length: SPIN_STEPS }, () => {
      const randomIndex = Math.floor(Math.random() * availableCharts.length);
      return availableCharts[randomIndex];
    });
  }, [chart, availableCharts]);

  if (!chart) {
    return null;
  }
  if (stopped) {
    return (
      <div className={styles.reel}>
        <div className={styles.reelFinal}>
          <ChartFromContext chartId={chartId} />
        </div>
      </div>
    );
  }

  const trackStyle = {
    "--spin-duration": `${2000 + index * 500}ms`,
    "--spin-start": `${-SPIN_STEPS * REEL_HEIGHT}px`,
    "--spin-midpoint": `${-SPIN_STEPS * REEL_HEIGHT * 0.2}px`,
    "--spin-offset": "0px",
  } as CSSProperties;
  return (
    <div className={styles.reel}>
      <div className={styles.reelWindow}>
        <div
          className={styles.reelTrack}
          style={trackStyle}
          onAnimationEnd={() => setStopped(true)}
        >
          <div className={styles.reelCell} key={`${chartId}-final`}>
            <SongCard chart={chart} onClick={() => undefined} />
          </div>
          {spinCharts.map((spinChart, idx) => (
            <div className={styles.reelCell} key={`${chartId}-spin-${idx}`}>
              <SongCard chart={spinChart} onClick={() => undefined} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ChartFromContext({ chartId }: { chartId: string }) {
  const chart = useDrawing((d) => d.charts.find((c) => c.id === chartId));
  const veto = useDrawing((d) => d.bans.find((b) => b.chartId === chartId));
  const protect = useDrawing((d) =>
    d.protects.find((b) => b.chartId === chartId),
  );
  const pocketPick = useDrawing((d) =>
    d.pocketPicks.find((b) => b.chartId === chartId),
  );
  const winner = useDrawing((d) =>
    d.winners.find((b) => b.chartId === chartId),
  );
  if (!chart) {
    return null;
  }
  return (
    <SongCard
      vetoedBy={veto?.player}
      protectedBy={protect?.player}
      replacedBy={pocketPick?.player}
      replacedWith={pocketPick?.pick}
      winner={winner?.player}
      chart={chart}
      actionsEnabled
    />
  );
}

function TournamentModeSpacer() {
  const showLabels = useConfigState((s) => s.showPlayerAndRoundLabels);
  if (showLabels) {
    return null;
  }
  return <div style={{ height: "15px" }} />;
}

const DrawnSet = memo<Props>(function DrawnSet({ drawing }) {
  const [backgroundImage] = useState(getRandomGradiant());
  const slotMachineMode = useConfigState((s) => s.slotMachineMode);
  const configState = useConfigState();
  const gameData = useDrawState((s) => s.gameData);
  const availableCharts = useMemo(
    () =>
      gameData && slotMachineMode
        ? Array.from(eligibleCharts(configState, gameData))
        : [],
    [configState, gameData, slotMachineMode],
  );

  return (
    <DrawingProvider initialDrawing={drawing}>
      <ErrorBoundary
        fallback={
          <div
            className={styles.drawing}
            style={{
              backgroundImage,
              padding: "2em",
              minHeight: "15em",
              display: "flex",
              justifyContent: "center",
            }}
          >
            <ErrorFallback />
          </div>
        }
      >
        <SyncWithPeers />
        <div
          key={drawing.id}
          style={{ backgroundImage }}
          className={styles.drawing}
        >
          <TournamentModeSpacer />
          <div id={`drawing-${drawing.id}`}>
            <SetLabels />
            <ChartList
              slotMachineMode={slotMachineMode}
              availableCharts={availableCharts}
            />
          </div>
          <DrawingActions />
        </div>
      </ErrorBoundary>
    </DrawingProvider>
  );
});

export default DrawnSet;
