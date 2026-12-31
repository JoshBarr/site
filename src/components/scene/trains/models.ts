// Dimensions in metres. The railhead is y = 0 and the cab faces +z.
export interface CarSize {
  length: number;
  width: number;
  height: number;
}

export { createMatangiGeometry, PANTOGRAPH_RISE } from "./matangi";

export { createCarriageGeometry } from "./sw";

export { createLocomotiveGeometry, DFT_HEADLIGHT } from "./dft";
