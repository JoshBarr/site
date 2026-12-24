import { useMemo, useEffect } from "react";
import { addFocusSubjects, type FocusSubject } from "../lens";
import { PreparedModels, useModels } from "../assets/PreparedModels";
import type { Models } from "../assets/modelPack";
import type { TileIndex } from "../terrain/manifest";
import { useGridFlow } from "../power/flow";
import { BucketFountain } from "../bucket/BucketFountain";
import { Fountain } from "../fountain/Fountain";
import { switchedOff } from "../stats";
import { LatticeTower } from "./LatticeTower";
import { Lighthouses } from "./Lighthouses";
import { useNearShadow } from "./nearShadow";
import { ObstructionLights } from "./ObstructionLights";
import { WindTurbines, type Wind } from "./WindTurbines";
import type {
  TowerData,
  BeaconData,
  BucketData,
  FountainData,
  FocusData,
} from "./prepared";

function useFocus(subjects: FocusData[]) {
  useEffect(
    () =>
      addFocusSubjects(
        subjects.map((subject): FocusSubject => {
          if (subject.kind === "ball") return subject;
          const { profile, ...post } = subject;

          return {
            ...post,
            radius: (height) => {
              for (let i = 1; i < profile.length; i++) {
                const [h, r] = profile[i];

                if (height <= h) {
                  const [bottom, base] = profile[i - 1];

                  return (
                    base +
                    (r - base) * Math.max(0, (height - bottom) / (h - bottom))
                  );
                }
              }

              return profile[profile.length - 1][1];
            },
          };
        })
      ),
    [subjects]
  );
}

function Towers({ models, wind }: { models: Models<TowerData>; wind: Wind }) {
  const { farms, towers, focus, lights } = models.metadata;
  useFocus(focus);

  const { farms: readings } = useGridFlow();
  const output: Record<string, number | null> = readings;

  const outputs = useMemo(
    () =>
      farms.map(({ feeds }) =>
        feeds.map((key) => (key ? (output[key] ?? null) : null))
      ),
    [farms, output]
  );

  return (
    <>
      <WindTurbines
        models={models}
        farms={farms}
        outputs={outputs}
        wind={wind}
      />
      {towers.map((tower) => (
        <LatticeTower key={tower.id} models={models} {...tower} />
      ))}
      <ObstructionLights lights={lights} />
    </>
  );
}

function Beacons({ models }: { models: Models<BeaconData> }) {
  useFocus(models.metadata.focus);

  return (
    <Lighthouses models={models} lighthouses={models.metadata.lighthouses} />
  );
}

export function Landmarks({
  assets,
  index,
  wind,
  lights = 0,
}: {
  assets: {
    towers?: string;
    lighthouses?: string;
    fountain?: string;
    bucket?: string;
  };
  index: TileIndex;
  wind: Wind;
  lights?: number;
}) {
  const towers = useModels<TowerData>(assets.towers);
  const lighthouses = useModels<BeaconData>(assets.lighthouses);
  useNearShadow(towers?.metadata.farms ?? []);
  const fountain = useMemo(() => !switchedOff("fountain"), []);
  const bucket = useMemo(() => !switchedOff("bucket"), []);

  return (
    <>
      {towers && <Towers models={towers} wind={wind} />}
      {lighthouses && <Beacons models={lighthouses} />}
      {assets.fountain && fountain && (
        <PreparedModels<FountainData> url={assets.fountain}>
          {(models) => (
            <Fountain
              models={models}
              index={index}
              wind={wind}
              lights={lights}
            />
          )}
        </PreparedModels>
      )}
      {assets.bucket && bucket && (
        <PreparedModels<BucketData> url={assets.bucket}>
          {(models) => (
            <BucketFountain models={models} wind={wind} lights={lights} />
          )}
        </PreparedModels>
      )}
    </>
  );
}
