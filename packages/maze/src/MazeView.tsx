import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from "react";
import { ToggleButtonGroup, type Key } from "react-aria-components";
import { IconExternalLink, IconShare, IconWand } from "@tabler/icons-react";
import {
  AlertDialog,
  Button,
  CanvasFrame,
  Checkbox,
  ControlGroup,
  EmbedButton,
  DotSwatch,
  getParam,
  isEmbedded,
  Legend,
  LineSwatch,
  PageLayout,
  Panel,
  PlaybackControls,
  reportCompletion,
  Select,
  sendToHost,
  Spacer,
  SquareSwatch,
  Status,
  ToggleButton,
} from "@algorithm-zoo/ui";
import {
  algorithmList,
  environmentFor,
  generateMaze,
  hiddenAlgosOf,
  offeredAlgosOf,
  mazeList,
  mazeSize,
  paints,
  speedFor,
  speeds,
  type Brush,
} from "./algorithms";
import MazeRenderer, { type SearchError } from "./mazeRenderer";
import { compressUrlData, isCompressionSupported } from "./data";

interface MazeViewProps {
  // From the host's "init" message, echoed back in messages to it
  appId: unknown;
  setup: unknown;
  // A shared maze to show, without the environment chooser or sharing
  exhibit: number[] | null;
  initialAlert?: SearchError;
}

const legendItems = [
  { label: "Open", swatch: <SquareSwatch fill="rgba(255, 0, 255, 0.5)" /> },
  { label: "Closed", swatch: <SquareSwatch fill="rgba(255, 127, 0, 0.3)" /> },
  {
    label: "Current",
    swatch: <DotSwatch fill="rgb(0, 200, 127)" stroke="rgba(0, 80, 50, 0.8)" />,
  },
  {
    label: "Neighbours",
    swatch: <DotSwatch fill="rgb(150, 0, 150)" stroke="rgb(150, 0, 150)" />,
  },
  { label: "Path", swatch: <LineSwatch color="rgba(0, 0, 255, 0.8)" /> },
  { label: "Start", swatch: <SquareSwatch fill="#00bb00" /> },
  { label: "Goal", swatch: <SquareSwatch fill="#ee0000" /> },
];

const BrushIcon = ({ size }: { size: number }) => (
  <svg width={16} height={16} aria-hidden>
    <rect
      x={(16 - size) / 2}
      y={(16 - size) / 2}
      width={size}
      height={size}
      fill="currentColor"
    />
  </svg>
);

const firstKey = (keys: Set<Key>) => [...keys][0];

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target.matches("input, select, textarea") ||
    target.closest('[role="listbox"]') !== null);

export const MazeView = ({
  appId,
  setup,
  exhibit,
  initialAlert,
}: MazeViewProps) => {
  const algorithms = useMemo(() => {
    // Offer what both the URL (?algorithms=) and the LMS's setup allow
    const hidden = hiddenAlgosOf(setup);
    const offered = offeredAlgosOf(getParam("algorithms"));
    const shown = algorithmList.filter(
      ({ id }) => !hidden.includes(id) && (!offered || offered.includes(id)),
    );
    return shown.length ? shown : algorithmList;
  }, [setup]);

  // The controls start as the URL parameters say
  const [initial] = useState(() => ({
    environment: environmentFor(getParam("environment")),
    algorithm:
      algorithms.find(({ id }) => id === getParam("algorithm")) ??
      algorithms[0],
    speed: speedFor(getParam("speed")),
  }));
  const [environment, setEnvironment] = useState(initial.environment);
  const [algorithmId, setAlgorithmId] = useState(initial.algorithm.id);
  const [speed, setSpeed] = useState(initial.speed);
  const [brush, setBrush] = useState<Brush>("small");
  const [paintIndex, setPaintIndex] = useState(0);
  const [alert, setAlert] = useState<SearchError | null>(initialAlert ?? null);
  const [isSharing, setIsSharing] = useState(false);
  // Algorithms chosen for an embed link
  const [embedAlgos, setEmbedAlgos] = useState(() =>
    algorithms.map(({ id }) => id),
  );

  const [renderer] = useState(
    () =>
      new MazeRenderer({
        maze: exhibit
          ? [...exhibit]
          : generateMaze(mazeList[Number(initial.environment)]),
        width: mazeSize,
        height: mazeSize,
        algorithm: initial.algorithm,
        speed: Number(initial.speed),
        // Learners complete the activity by finding a goal
        onFound: exhibit ? undefined : reportCompletion,
        onError: setAlert,
      }),
  );
  const status = useSyncExternalStore(renderer.subscribe, renderer.getStatus);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    renderer.attach(canvasRef.current!);
    return () => renderer.detach();
  }, [renderer]);

  // Keys 1-9 choose the paint, and 0 switches the brush size
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTyping(event.target) || !/^[0-9]$/.test(event.key)) return;
      const index = Number(event.key) - 1;
      if (index === -1) {
        setBrush((current) => (current === "small" ? "large" : "small"));
      } else if (index < paints.length) {
        setPaintIndex(index);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // The last pointer position while drawing a stroke
  const stroke = useRef<{ x: number; y: number } | null>(null);
  const isDrawing = useRef(false);

  const draw = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    // Fill in between pointer events, so quick strokes don't leave gaps
    const from = stroke.current ?? { x, y };
    const steps = Math.max(
      1,
      Math.ceil(Math.hypot(x - from.x, y - from.y) / 2),
    );
    for (let i = 1; i <= steps; i++) {
      renderer.drawTool(
        brush,
        paints[paintIndex].value,
        from.x + ((x - from.x) * i) / steps,
        from.y + ((y - from.y) * i) / steps,
      );
    }
    stroke.current = { x, y };
  };

  const share = async () => {
    const data = { ...renderer.getMaze(), setup };
    const thumbnail = renderer.getImageDataUrl();
    setIsSharing(true);
    try {
      const encoded = await compressUrlData(data);
      const url = window.location.href.split("?")[0] + "?" + encoded;
      const message = {
        action: "share",
        attachments: [
          { url, title: "Maze", contentType: "text/html", height: 960 },
        ],
        thumbnail,
        id: appId,
      };
      sendToHost(message);
    } catch (err) {
      console.error(err);
      setAlert({
        title: "Unable to share",
        message: "This maze couldn't be saved to a link.",
      });
    } finally {
      setIsSharing(false);
    }
  };

  const brushLabel = useId();
  const paintLabel = useId();
  const algorithm =
    algorithms.find(({ id }) => id === algorithmId) ?? algorithms[0];
  // Sharing posts the maze to the embedding LMS, so needs one
  const canShare = !exhibit && isEmbedded() && isCompressionSupported();
  const tabLink =
    exhibit && isEmbedded() && !window.location.search.endsWith("&tab")
      ? `${window.location.href}&tab`
      : null;

  const controls = (
    <>
      {!exhibit && (
        <ControlGroup>
          <Select
            label="Environment"
            options={mazeList.map(({ name }, index) => ({
              id: String(index),
              label: name,
            }))}
            value={environment}
            onChange={setEnvironment}
          />
          <Button
            onPress={() =>
              renderer.updateMaze(generateMaze(mazeList[Number(environment)]))
            }
          >
            <IconWand size={18} aria-hidden /> Generate
          </Button>
        </ControlGroup>
      )}
      <ControlGroup>
        <Select
          label="Algorithm"
          options={algorithms.map(({ id, name }) => ({ id, label: name }))}
          value={algorithm.id}
          onChange={(id) => {
            setAlgorithmId(id);
            renderer.setAlgorithm(
              algorithms.find((a) => a.id === id) ?? algorithms[0],
            );
          }}
        />
      </ControlGroup>
      <PlaybackControls
        onPlay={() => renderer.startSearch()}
        onStop={() => renderer.pauseSearch()}
        onStep={() => renderer.stepSearch(1)}
        onReset={() => renderer.resetSearch()}
        canStep={!status.isDone}
        canReset
        isPlaying={status.isSearching}
      />
      <ControlGroup>
        <Select
          label="Speed"
          options={speeds.map(({ id, label }) => ({ id, label }))}
          value={speed}
          onChange={(value) => {
            setSpeed(value);
            renderer.setSpeed(Number(value));
          }}
        />
      </ControlGroup>
      <Spacer />
      <Status>
        {status.cost !== null && (
          <span>
            Path cost: <strong>{status.cost}</strong>
          </span>
        )}
      </Status>
    </>
  );

  const stage = (
    <>
      <CanvasFrame>
        <canvas
          id="maze-canvas"
          className="maze-canvas"
          ref={canvasRef}
          role="img"
          aria-label="Maze"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            isDrawing.current = true;
            stroke.current = null;
            draw(event);
          }}
          onPointerMove={(event) => {
            if (isDrawing.current) draw(event);
          }}
          onPointerUp={() => {
            isDrawing.current = false;
          }}
          onPointerCancel={() => {
            isDrawing.current = false;
          }}
        />
      </CanvasFrame>
      <div className="maze-fill">
        <Legend items={legendItems} />
      </div>
      <div className="maze-tools maze-fill">
        <div className="az-field">
          <span className="az-label" id={brushLabel}>
            Brush
          </span>
          <ToggleButtonGroup
            className="az-toggle-group"
            aria-labelledby={brushLabel}
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={[brush]}
            onSelectionChange={(keys) => setBrush(firstKey(keys) as Brush)}
          >
            <ToggleButton id="small" aria-keyshortcuts="0">
              <BrushIcon size={6} /> Small
            </ToggleButton>
            <ToggleButton id="large" aria-keyshortcuts="0">
              <BrushIcon size={12} /> Large
            </ToggleButton>
          </ToggleButtonGroup>
        </div>
        <div className="az-field">
          <span className="az-label" id={paintLabel}>
            Paint
          </span>
          <ToggleButtonGroup
            className="az-toggle-group maze-paints"
            aria-labelledby={paintLabel}
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={[paints[paintIndex].id]}
            onSelectionChange={(keys) =>
              setPaintIndex(paints.findIndex(({ id }) => id === firstKey(keys)))
            }
          >
            {paints.map(({ id, label, colour }, index) => (
              <ToggleButton
                key={id}
                id={id}
                aria-keyshortcuts={String(index + 1)}
              >
                <SquareSwatch fill={colour} stroke="#6b7280" /> {label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </div>
        {(canShare || tabLink) && (
          <div className="maze-tools-end">
            {canShare && (
              <Button onPress={share} isDisabled={isSharing}>
                <IconShare size={18} aria-hidden /> Share
              </Button>
            )}
            {tabLink && (
              <a href={tabLink} target="_blank" rel="noopener">
                Open in new tab <IconExternalLink size={14} aria-hidden />
              </a>
            )}
          </div>
        )}
      </div>
      <p className="maze-hint maze-fill">
        Draw on the maze to change it. Keys 1–9 choose the paint, and 0 switches
        the brush size.
      </p>
    </>
  );

  return (
    <>
      <PageLayout
        title="Maze search playground"
        summary="Draw a maze, then watch search algorithms find their way from the start to the goal."
        homeHref="../"
        headerActions={
          !exhibit && (
            <EmbedButton
              params={{
                environment: mazeList[Number(environment)]?.key,
                algorithms:
                  embedAlgos.length === algorithmList.length
                    ? undefined
                    : embedAlgos.join(","),
                algorithm: embedAlgos.includes(algorithm.id)
                  ? algorithm.id
                  : embedAlgos[0],
                speed: speeds.find(({ id }) => id === speed)?.key,
              }}
              options={
                <fieldset className="az-options">
                  <legend>Algorithms to offer</legend>
                  <div className="az-options-grid">
                    {algorithmList.map(({ id, name }) => (
                      <Checkbox
                        key={id}
                        value={id}
                        isSelected={embedAlgos.includes(id)}
                        onChange={(isSelected) =>
                          setEmbedAlgos((ids) =>
                            isSelected
                              ? algorithmList
                                  .map((a) => a.id)
                                  .filter((a) => a === id || ids.includes(a))
                              : // Keep at least one
                                ids.length > 1
                                ? ids.filter((a) => a !== id)
                                : ids,
                          )
                        }
                      >
                        {name}
                      </Checkbox>
                    ))}
                  </div>
                </fieldset>
              }
              summary={`${mazeList[Number(environment)]?.name}, ${algorithm.name}`}
              extras={[
                {
                  label: "Setup link",
                  url: `${window.location.origin}${window.location.pathname}?setup`,
                  description:
                    "For an OpenLearning iFrame widget with \u201CSupports custom setup\u201D: lets the teacher choose which algorithms learners see.",
                },
              ]}
            />
          )
        }
        controls={controls}
        stage={stage}
        side={
          <Panel title="How it works">
            <h3 className="maze-algorithm-name">{algorithm.name}</h3>
            <p>{algorithm.description}</p>
            <pre className="az-code">{algorithm.code}</pre>
          </Panel>
        }
      />
      {alert && (
        <AlertDialog
          title={alert.title}
          message={alert.message}
          onClose={() => setAlert(null)}
        />
      )}
    </>
  );
};
