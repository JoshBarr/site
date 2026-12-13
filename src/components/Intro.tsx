import React, { useSyncExternalStore } from "react";
import { firstViewProgress, subscribeFirstViewProgress } from "./scene/loading";

/** The homepage's heading, over the scene while it loads. */
export const Intro: React.FC<{
  /** Fades it out. */
  hidden: boolean;
}> = ({ hidden }) => {
  const progress = useSyncExternalStore(
    subscribeFirstViewProgress,
    firstViewProgress,
    () => 0
  );

  const percent = Math.round(progress * 100);

  return (
    <div className={`hero__intro${hidden ? " hero__intro--hidden" : ""}`}>
      <div className="container grid">
        <h1 className="grid-span-12 grid-span-9@medium hero__title page-title theme-text">
          <span className="hero__sentence">
            <span className="hero__name">Te Whanganui-a-Tara</span>
            <span className="dim">/</span>
            <wbr />
            <span>Wellington</span>
          </span>
          <span
            className="hero__sentence hero__invitation"
            role="progressbar"
            aria-label="Loading the scene"
            aria-valuenow={percent}
            aria-hidden={hidden}
          >
            {" Loading "}
            <span className="hero__loading-count">{percent}%</span>
          </span>
        </h1>
      </div>
    </div>
  );
};
