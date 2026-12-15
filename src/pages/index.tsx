import React, { useCallback, useEffect, useState } from "react";
import Layout from "../components/layout";
import SEO from "../components/seo";
import { Intro } from "../components/Intro";
import { GetStaticProps } from "next";
import dynamic from "next/dynamic";
import { SceneControls } from "../components/scene/controls/SceneControls";

const WellingtonScene = dynamic(
  async () =>
    (await import("../components/scene/WellingtonScene")).WellingtonScene,
  { ssr: false }
);

/**
 * Set once the scene's been shown. Back on the homepage its tiles are in the
 * browser's cache: they all revalidate before it settles, but the view is
 * there in a second or two, so it fades straight up without the intro.
 */
let shownBefore = false;

const IndexPage: React.FC = () => {
  const [skipIntro] = useState(() => shownBefore);
  const [loaded, setLoaded] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const onReveal = useCallback(() => setRevealing(true), []);
  const [clouds, setClouds] = useState(true);
  const [wind, setWind] = useState(false);
  const onLoaded = useCallback(() => setLoaded(true), []);
  // The intro's shown while the scene loads, then gives way to it.
  const revealed = skipIntro || loaded;

  useEffect(() => {
    if (revealed) shownBefore = true;
  }, [revealed]);

  return (
    <Layout theme="theme--hero" footer={false} floatingHeader>
      <SEO
        title="Te Whanganui-a-Tara / Wellington"
        description="Explore Wellington in 3D with live weather and transport data. Follow a ferry across the harbour, watch the clouds roll in or rewind the last 30 days."
        path="/"
      />

      <div
        className={
          skipIntro ? "hero__scene hero__scene--return" : "hero__scene"
        }
      >
        <WellingtonScene
          clouds={clouds}
          wind={wind}
          skipIntro={skipIntro}
          onReveal={onReveal}
          onSettled={onLoaded}
        />
        <Intro hidden={revealing || revealed} />
        {/* Once the scene's shown, not over the intro. */}
        {revealed && (
          <SceneControls
            clouds={clouds}
            onCloudsChange={setClouds}
            wind={wind}
            onWindChange={setWind}
          />
        )}
      </div>
    </Layout>
  );
};

export const getStaticProps: GetStaticProps = async () => ({
  props: { isDark: true },
});

export default IndexPage;
