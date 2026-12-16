import { css } from "@emotion/css";
import { DataType } from "../../algorithms/DiscreteSearch/nodeSets";

interface IMember {
  value: string;
  rank?: number;
}

const DESCRIPTIONS: Record<DataType, string> = {
  [DataType.Stack]:
    "Frontier: a stack. The next node taken is on the left (last in).",
  [DataType.Queue]:
    "Frontier: a queue. The next node taken is on the left (first in).",
  [DataType.PriorityQueue]:
    "Frontier: a priority queue. The next node taken is on the left (lowest rank).",
};

const viewCss = css`
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.87rem;
  color: var(--az-muted);
`;

// One row of fixed height, scrolling sideways when full, so the page
// doesn't change height as the frontier grows and shrinks
const itemsCss = css`
  display: flex;
  flex-wrap: nowrap;
  overflow-x: auto;
  gap: 6px;
  height: 38px;
  align-items: center;
  flex: none;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const itemCss = css`
  flex: none;
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 999px;
  background: #ccf;
  color: #111827;
  font-weight: 650;

  &:first-of-type {
    box-shadow: 0 0 0 2px var(--az-accent);
  }

  span {
    font-family: var(--az-mono);
    font-weight: 400;
    font-size: 0.8rem;
  }
`;

// The search's frontier, in the order nodes will be taken from it
export const OpenSetView = ({
  members,
  dataType,
}: {
  members: IMember[];
  dataType: DataType;
}) => {
  const items =
    dataType === DataType.PriorityQueue
      ? [...members].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
      : dataType === DataType.Stack
        ? [...members].reverse()
        : members;

  return (
    <div className={`az-fit ${viewCss}`}>
      {DESCRIPTIONS[dataType]}
      <ul className={itemsCss} aria-label="Frontier">
        {items.length === 0 ? (
          <li>Empty</li>
        ) : (
          items.map((item) => (
            <li key={item.value} className={itemCss}>
              {item.value}
              {item.rank !== undefined && (
                <span>{Math.round(item.rank * 100) / 100}</span>
              )}
            </li>
          ))
        )}
      </ul>
    </div>
  );
};
