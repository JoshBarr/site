// When in a frame a layer does its work (react-three-fiber runs useFrame
// callbacks lowest priority first): the layers move what they draw at 0,
// the camera's put where the frame's drawn from at 0.5 (CAMERA_PRIORITY in
// ./WellingtonScene.tsx), and the clouds draw the frame at 1.

/**
 * For what's chosen by the view: after the camera's where the frame's drawn
 * from, before it's drawn. A frame sooner, and a cut to another view would
 * be drawn with the last view's choice.
 */
export const VIEW_PRIORITY = 0.75;
