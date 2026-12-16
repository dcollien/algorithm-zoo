import { useState } from "react";
import { Checkbox, PageLayout, Panel, sendToHost } from "@algorithm-zoo/ui";
import { algorithmList, hiddenAlgosOf } from "./algorithms";

interface SetupViewProps {
  appId: unknown;
  setup: unknown;
}

// For the course author: choose which algorithms learners see
export const SetupView = ({ appId, setup }: SetupViewProps) => {
  const [hidden, setHidden] = useState(() => {
    const initial = hiddenAlgosOf(setup);
    return algorithmList
      .map(({ id }) => id)
      .filter((id) => initial.includes(id));
  });

  const setShown = (id: string, isShown: boolean) => {
    const next = algorithmList
      .map((algorithm) => algorithm.id)
      .filter((other) => (other === id ? !isShown : hidden.includes(other)));
    setHidden(next);
    sendToHost({ action: "set", name: "hiddenAlgos", value: next, id: appId });
  };

  return (
    <PageLayout
      title="Maze search playground"
      summary="Choose the search algorithms learners can pick from."
      homeHref="../"
      stage={
        <Panel title="Algorithms">
          <ul className="maze-setup-list">
            {algorithmList.map(({ id, name }) => (
              <li key={id}>
                <Checkbox
                  value={id}
                  isSelected={!hidden.includes(id)}
                  onChange={(isShown) => setShown(id, isShown)}
                >
                  {name}
                </Checkbox>
              </li>
            ))}
          </ul>
        </Panel>
      }
    />
  );
};
