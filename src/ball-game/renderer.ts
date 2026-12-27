import type { mat4 } from 'gl-matrix';
import { ballRadius, platformHalfWidth } from './physics';

type Color = [number, number, number];

export interface Colors {
  background: Color;
  line: Color;
  ball: Color;
  player: Color;
}

const ballVertexShader = `#version 300 es
in vec3 aDirection;
in vec3 aCenter;
uniform mat4 uViewProjection;
uniform vec3 uBallColor;
uniform vec3 uPlayerColor;
out vec3 vNormal;
flat out vec3 vColor;

void main() {
  vNormal = aDirection;
  vColor = gl_InstanceID == 0 ? uPlayerColor : uBallColor;
  gl_Position = uViewProjection * vec4(aCenter + aDirection * float(${ballRadius}), 1.0);
}`;

const ballFragmentShader = `#version 300 es
precision highp float;
in vec3 vNormal;
flat in vec3 vColor;
out vec4 color;

void main() {
  float light = max(dot(normalize(vNormal), normalize(vec3(0.4, 1.0, 0.5))), 0.0);
  color = vec4(vColor * (0.5 + 0.6 * light), 1.0);
}`;

const platformVertexShader = `#version 300 es
in vec2 aCorner;
uniform mat4 uViewProjection;
out vec2 vGround;

void main() {
  vGround = aCorner * float(${platformHalfWidth});
  gl_Position = uViewProjection * vec4(vGround.x, 0.0, vGround.y, 1.0);
}`;

const platformFragmentShader = `#version 300 es
precision highp float;
in vec2 vGround;
uniform vec3 uBackground;
uniform vec3 uLine;
out vec4 color;

void main() {
  vec2 cell = vGround / 20.0;
  vec2 pixelsFromLine = abs(fract(cell - 0.5) - 0.5) / fwidth(cell);
  float line = 1.0 - min(min(pixelsFromLine.x, pixelsFromLine.y), 1.0);
  color = vec4(mix(mix(uBackground, uLine, 0.35), uLine, line), 1.0);
}`;

const shadowVertexShader = `#version 300 es
in vec2 aCorner;
in vec3 aCenter;
uniform mat4 uViewProjection;
out vec2 vOffset;
out vec2 vGround;
out float vStrength;

void main() {
  float height = max(aCenter.y - float(${ballRadius}), 0.0);
  vOffset = aCorner;
  vGround = aCenter.xz + aCorner * (float(${ballRadius}) * 1.3 + height * 0.03);
  vStrength = aCenter.y < 0.0 ? 0.0 : 0.4 / (1.0 + height * 0.03);
  gl_Position = uViewProjection * vec4(vGround.x, 0.0, vGround.y, 1.0);
}`;

const shadowFragmentShader = `#version 300 es
precision highp float;
in vec2 vOffset;
in vec2 vGround;
in float vStrength;
out vec4 color;

void main() {
  if (max(abs(vGround.x), abs(vGround.y)) > float(${platformHalfWidth})) discard;
  color = vec4(0.0, 0.0, 0.0, vStrength * (1.0 - smoothstep(0.3, 1.0, length(vOffset))));
}`;

const sphereMesh = (rings: number, segments: number) => {
  const directions: number[] = [];
  const indices: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const polar = (Math.PI * ring) / rings;
    for (let segment = 0; segment <= segments; segment++) {
      const around = (2 * Math.PI * segment) / segments;
      directions.push(
        Math.sin(polar) * Math.cos(around),
        Math.cos(polar),
        Math.sin(polar) * Math.sin(around),
      );
      if (ring === rings || segment === segments) continue;
      const corner = ring * (segments + 1) + segment;
      const below = corner + segments + 1;
      indices.push(corner, corner + 1, below, below, corner + 1, below + 1);
    }
  }
  return { directions: new Float32Array(directions), indices: new Uint16Array(indices) };
};

const createProgram = (
  gl: WebGL2RenderingContext,
  vertexSource: string,
  fragmentSource: string,
) => {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? 'The shader program did not link');
  }
  return program;
};

export const createRenderer = (gl: WebGL2RenderingContext) => {
  const programs = {
    platform: createProgram(gl, platformVertexShader, platformFragmentShader),
    shadow: createProgram(gl, shadowVertexShader, shadowFragmentShader),
    ball: createProgram(gl, ballVertexShader, ballFragmentShader),
  };
  const sphere = sphereMesh(12, 18);
  const centers = gl.createBuffer();

  const attribute = (
    program: WebGLProgram,
    name: string,
    buffer: WebGLBuffer,
    { size, perInstance = false }: { size: number; perInstance?: boolean },
  ) => {
    const location = gl.getAttribLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    if (perInstance) gl.vertexAttribDivisor(location, 1);
  };

  const staticBuffer = (values: Float32Array<ArrayBuffer>) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
    return buffer;
  };

  const vertexArray = (bindAttributes: () => void) => {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    bindAttributes();
    gl.bindVertexArray(null);
    return array;
  };

  const square = staticBuffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  const directions = staticBuffer(sphere.directions);

  const platform = vertexArray(() => attribute(programs.platform, 'aCorner', square, { size: 2 }));
  const shadows = vertexArray(() => {
    attribute(programs.shadow, 'aCorner', square, { size: 2 });
    attribute(programs.shadow, 'aCenter', centers, { size: 3, perInstance: true });
  });
  const balls = vertexArray(() => {
    attribute(programs.ball, 'aDirection', directions, { size: 3 });
    attribute(programs.ball, 'aCenter', centers, { size: 3, perInstance: true });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sphere.indices, gl.STATIC_DRAW);
  });

  const use = (program: WebGLProgram, viewProjection: mat4) => {
    gl.useProgram(program);
    gl.uniformMatrix4fv(
      gl.getUniformLocation(program, 'uViewProjection'),
      false,
      viewProjection as Float32Array,
    );
  };
  const setColor = (program: WebGLProgram, name: string, color: Color) =>
    gl.uniform3fv(gl.getUniformLocation(program, name), color);

  const drawPlatform = (viewProjection: mat4, colors: Colors) => {
    use(programs.platform, viewProjection);
    setColor(programs.platform, 'uBackground', colors.background);
    setColor(programs.platform, 'uLine', colors.line);
    gl.bindVertexArray(platform);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const drawShadows = (viewProjection: mat4, count: number) => {
    use(programs.shadow, viewProjection);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.bindVertexArray(shadows);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
  };

  const drawBalls = (viewProjection: mat4, colors: Colors, count: number) => {
    use(programs.ball, viewProjection);
    setColor(programs.ball, 'uBallColor', colors.ball);
    setColor(programs.ball, 'uPlayerColor', colors.player);
    gl.bindVertexArray(balls);
    gl.drawElementsInstanced(gl.TRIANGLES, sphere.indices.length, gl.UNSIGNED_SHORT, 0, count);
  };

  gl.enable(gl.DEPTH_TEST);

  return {
    draw(positions: Float32Array<ArrayBuffer>, viewProjection: mat4, colors: Colors) {
      const count = positions.length / 3;
      gl.bindBuffer(gl.ARRAY_BUFFER, centers);
      gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);

      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawPlatform(viewProjection, colors);
      drawShadows(viewProjection, count);
      drawBalls(viewProjection, colors, count);
    },
  };
};
