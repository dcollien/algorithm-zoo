import { demos } from "../../demoList";
import { RRTPlanningDemo } from "./RRTPlanning";
import { examples } from "./examples";

const RRTDemo = () => (
  <RRTPlanningDemo
    algorithm="RRT"
    title={demos.rrt.title}
    summary={demos.rrt.description}
    examples={examples}
  />
);

export default RRTDemo;
