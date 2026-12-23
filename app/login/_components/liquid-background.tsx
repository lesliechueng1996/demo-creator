'use client';

import { useEffect, useRef } from 'react';

const IMAGE_SRC = '/images/login_bg.jpg';
const MAX_TEXTURE_SIZE = 2048;

const VERTEX_SHADER = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform float uTime;
uniform vec2 uCoverScale;
uniform vec2 uCoverOffset;

void main() {
  vec2 uv = vUv * uCoverScale + uCoverOffset;
  float t = uTime * 0.18;
  vec2 flow;
  flow.x = sin(uv.y * 6.4 + t) * 0.020
    + sin(uv.y * 2.7 - t * 0.62 + uv.x * 1.8) * 0.014;
  flow.y = cos(uv.x * 5.6 + t * 0.78) * 0.016
    + sin((uv.x + uv.y) * 3.8 - t * 0.48) * 0.012;
  vec2 warped = uv + flow;
  warped += 0.008 * vec2(
    sin(warped.y * 11.0 - t * 0.9),
    cos(warped.x * 9.5 + t * 0.7)
  );
  gl_FragColor = texture2D(uTex, clamp(warped, 0.001, 0.999));
}
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
) {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function coverTransform(
  canvasWidth: number,
  canvasHeight: number,
  imageWidth: number,
  imageHeight: number,
) {
  const canvasAspect = canvasWidth / canvasHeight;
  const imageAspect = imageWidth / imageHeight;
  if (canvasAspect > imageAspect) {
    const scaleY = imageAspect / canvasAspect;
    return {
      scale: [1, scaleY] as const,
      offset: [0, (1 - scaleY) * 0.5] as const,
    };
  }
  const scaleX = canvasAspect / imageAspect;
  return {
    scale: [scaleX, 1] as const,
    offset: [(1 - scaleX) * 0.5, 0] as const,
  };
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  imageWidth: number,
  imageHeight: number,
  canvasWidth: number,
  canvasHeight: number,
) {
  const scale = Math.max(canvasWidth / imageWidth, canvasHeight / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  ctx.drawImage(
    image,
    (canvasWidth - width) * 0.5,
    (canvasHeight - height) * 0.5,
    width,
    height,
  );
}

export function LiquidBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const image = new Image();
    image.decoding = 'async';
    image.src = IMAGE_SRC;

    let disposed = false;
    let started = false;
    let frame = 0;
    let gl: WebGLRenderingContext | null = null;
    let program: WebGLProgram | null = null;
    let texture: WebGLTexture | null = null;
    let buffer: WebGLBuffer | null = null;
    let glCanvas: HTMLCanvasElement | null = null;
    let imageWidth = 0;
    let imageHeight = 0;
    const startedAt = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      if (
        glCanvas &&
        (glCanvas.width !== width || glCanvas.height !== height)
      ) {
        glCanvas.width = width;
        glCanvas.height = height;
        gl?.viewport(0, 0, width, height);
      }
    };

    const paintFallback = () => {
      if (!imageWidth || !imageHeight) {
        return;
      }
      resize();
      drawCover(
        ctx,
        image,
        imageWidth,
        imageHeight,
        canvas.width,
        canvas.height,
      );
    };

    const paintLiquid = (time: number) => {
      if (!gl || !program || !glCanvas) {
        paintFallback();
        return;
      }
      resize();
      const cover = coverTransform(
        canvas.width,
        canvas.height,
        imageWidth,
        imageHeight,
      );
      gl.useProgram.call(gl, program);
      gl.uniform1f(gl.getUniformLocation(program, 'uTime'), time);
      gl.uniform2f(
        gl.getUniformLocation(program, 'uCoverScale'),
        cover.scale[0],
        cover.scale[1],
      );
      gl.uniform2f(
        gl.getUniformLocation(program, 'uCoverOffset'),
        cover.offset[0],
        cover.offset[1],
      );
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      ctx.drawImage(glCanvas, 0, 0, canvas.width, canvas.height);
    };

    const tick = (now: number) => {
      if (disposed) {
        return;
      }
      paintLiquid((now - startedAt) / 1000);
      frame = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (disposed || started || !image.naturalWidth) {
        return;
      }
      started = true;
      imageWidth = image.naturalWidth;
      imageHeight = image.naturalHeight;
      resize();

      glCanvas = document.createElement('canvas');
      glCanvas.width = canvas.width;
      glCanvas.height = canvas.height;
      gl = glCanvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: true,
      });

      if (gl) {
        const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
        const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
        program = gl.createProgram();
        if (vertex && fragment && program) {
          gl.attachShader(program, vertex);
          gl.attachShader(program, fragment);
          gl.linkProgram(program);
          gl.deleteShader(vertex);
          gl.deleteShader(fragment);
          if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            program = null;
          }
        } else {
          program = null;
        }

        if (program) {
          const maxSize = Math.min(
            MAX_TEXTURE_SIZE,
            gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
          );
          const scale = Math.min(
            1,
            maxSize / Math.max(imageWidth, imageHeight),
          );
          const texWidth = Math.max(1, Math.round(imageWidth * scale));
          const texHeight = Math.max(1, Math.round(imageHeight * scale));
          const texCanvas = document.createElement('canvas');
          texCanvas.width = texWidth;
          texCanvas.height = texHeight;
          const texCtx = texCanvas.getContext('2d');
          texCtx?.drawImage(image, 0, 0, texWidth, texHeight);

          texture = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            texCanvas,
          );

          buffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
            gl.STATIC_DRAW,
          );
          const location = gl.getAttribLocation(program, 'aPos');
          gl.enableVertexAttribArray(location);
          gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
          gl.useProgram.call(gl, program);
          gl.uniform1i(gl.getUniformLocation(program, 'uTex'), 0);
          gl.viewport(0, 0, glCanvas.width, glCanvas.height);
        }
      }

      if (reducedMotion || !program) {
        paintLiquid(0);
        return;
      }
      frame = window.requestAnimationFrame(tick);
    };

    const onResize = () => {
      if (reducedMotion || !program) {
        paintLiquid(0);
      }
    };

    image.onload = start;
    if (image.complete) {
      start();
    }
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
      if (gl) {
        if (texture) gl.deleteTexture(texture);
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
    />
  );
}
