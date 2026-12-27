import { mat4, vec3 } from 'gl-matrix';

const verticalFieldOfView = Math.PI / 4;
const lowestElevation = 0.15;
const highestElevation = 1.45;
const radiansPerPixel = 0.006;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export class Camera {
  private azimuth = 0.35;
  private elevation = 0.5;
  private readonly distance = 420;

  turn(horizontalPixels: number, verticalPixels: number) {
    this.azimuth -= horizontalPixels * radiansPerPixel;
    this.elevation = clamp(
      this.elevation + verticalPixels * radiansPerPixel,
      lowestElevation,
      highestElevation,
    );
  }

  directionOnGround(right: number, forward: number) {
    const length = Math.hypot(right, forward) || 1;
    const sin = Math.sin(this.azimuth);
    const cos = Math.cos(this.azimuth);
    return {
      x: (right * cos - forward * sin) / length,
      z: (-right * sin - forward * cos) / length,
    };
  }

  viewProjection(target: vec3, aspectRatio: number) {
    const eye = vec3.fromValues(
      Math.sin(this.azimuth) * Math.cos(this.elevation),
      Math.sin(this.elevation),
      Math.cos(this.azimuth) * Math.cos(this.elevation),
    );
    vec3.scaleAndAdd(eye, target, eye, this.distance);
    const view = mat4.lookAt(mat4.create(), eye, target, [0, 1, 0]);
    const projection = mat4.perspective(mat4.create(), verticalFieldOfView, aspectRatio, 10, 4000);
    return mat4.multiply(mat4.create(), projection, view);
  }
}
