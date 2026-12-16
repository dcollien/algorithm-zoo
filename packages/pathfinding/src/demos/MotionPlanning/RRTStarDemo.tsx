import { demos } from "../../demoList";
import { RRTPlanningDemo } from "./RRTPlanning";
import { examples } from "./examples";

const RRTStarDemo = () => (
  <RRTPlanningDemo
    algorithm="RRT*"
    title={demos["rrt-star"].title}
    summary={demos["rrt-star"].description}
    examples={examples}
  />
);

export default RRTStarDemo;
