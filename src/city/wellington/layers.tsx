import { useEffect } from "react";
import { obstructionLights } from "../../components/scene/landmarks/common";
import { Details } from "../../components/scene/details/Details";
import { PreparedModels } from "../../components/scene/assets/PreparedModels";
import { city } from "./scene";
import type { CityLayerProps } from "../layers";
import { Quakes } from "../../components/scene/quakes/Quakes";
import type { StadiumData } from "../../components/scene/events/Stadium";
import { Events } from "../../components/scene/events/Events";
import { Landmarks } from "../../components/scene/landmarks/Landmarks";
import { Power } from "../../components/scene/power/Power";
import { Vessels } from "../../components/scene/vessels/Vessels";
import {
  Marinas,
  type MarinaGroups,
} from "../../components/scene/vessels/Marinas";
import { Flights } from "../../components/scene/flights/Flights";
import { Railway } from "../../components/scene/trains/Railway";
import { Birds } from "../../components/scene/birds/Birds";
import { Sheep } from "../../components/scene/sheep/Sheep";
import type { CableData } from "../../components/scene/trains/prepared";
import { CableCar } from "../../components/scene/cablecar/CableCar";
import { Buses } from "../../components/scene/buses/Buses";
import { Traffic } from "../../components/scene/traffic/Traffic";
import { StreetLights } from "../../components/scene/traffic/StreetLights";
import { Signs } from "../../components/scene/traffic/signs/Signs";
import { Tunnels } from "../../components/scene/tunnels/Tunnels";
import { AirfieldLights } from "../../components/scene/airport/AirfieldLights";

export function CityLayers({
  shown,
  index,
  cache,
  lights,
  conditions,
  heightAt,
  sea,
  time,
  vegetation,
  sunAltitude,
}: CityLayerProps) {
  // The detail tiles and the regional beacons share the same dusk ramp.
  useEffect(() => {
    obstructionLights.value = lights;
  }, [lights]);

  return (
    <>
      {shown("quakes") && <Quakes index={index} />}
      {shown("landmarks") && (
        <Landmarks
          assets={{
            towers: "/scenery/towers.bin",
            lighthouses: "/scenery/lighthouses.bin",
            fountain: "/scenery/fountain.bin",
            bucket: "/scenery/bucket.bin",
          }}
          index={index}
          wind={conditions.wind}
          lights={lights}
        />
      )}
      {shown("details") && (
        <Details
          vegetation={vegetation}
          index={index}
          root="/scenery/details"
        />
      )}
      {shown("power") && <Power root="/scenery/power" />}
      {shown("events") && (
        <PreparedModels<StadiumData> url="/scenery/stadium.bin">
          {(models) => <Events models={models} />}
        </PreparedModels>
      )}
      {city.airfield && shown("airfield") && (
        <PreparedModels url={city.airfield.lights}>
          {(models) => <AirfieldLights models={models} lights={lights} />}
        </PreparedModels>
      )}
      {shown("vessels") && (
        <Vessels
          moorings="/scenery/moorings.bin"
          index={index}
          sea={sea}
          lights={lights}
        />
      )}
      {shown("marinas") && (
        <PreparedModels<MarinaGroups> url="/scenery/marinas.bin">
          {(models) => <Marinas models={models} />}
        </PreparedModels>
      )}
      {shown("railway") && <Railway index={index} lights={lights} />}
      {shown("cablecar") && (
        <PreparedModels<CableData> url="/scenery/cablecar.bin">
          {(models) => <CableCar models={models} lights={lights} />}
        </PreparedModels>
      )}
      {shown("traffic") && (
        <Traffic cache={cache} index={index} lights={lights} time={time} />
      )}
      {shown("streetlights") && <StreetLights lights={lights} />}
      {shown("signs") && <Signs index={index} lights={lights} />}
      {shown("tunnels") && <Tunnels />}
      {shown("buses") && (
        <Buses index={index} heightAt={heightAt} lights={lights} />
      )}
      {shown("flights") && (
        <Flights
          index={index}
          heightAt={heightAt}
          lights={lights}
          windFrom={conditions.wind.direction}
        />
      )}
      {shown("sheep") && <Sheep index={index} heightAt={heightAt} />}
      {shown("birds") && (
        <Birds index={index} heightAt={heightAt} sunAltitude={sunAltitude} />
      )}
    </>
  );
}
