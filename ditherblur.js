'use strict';
// Dither Blur (FX タブ Blur 欄。ジッター付き 2 半径 Kawase ブラー) のフラグメントシェーダ。
// GARA の後段パス (GL.ditherProg) と Projector の下敷き (desktop/backdrop.html。落ちたときの映像に 1.0 で掛ける) が共有する。
// 入力: vUv / uTex / uRes / uAmount (0..1、指数カーブ)
const DITHER_BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 frag;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uAmount;
float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
vec3 kawase(vec2 uv, float r){
  vec2 jitter = vec2(rnd(uv), rnd(uv + 0.47));
  vec2 o = jitter * r * vec2(uRes.x/uRes.y, 1.0);
  vec3 c = texture(uTex, clamp(uv + o*vec2( 1.0,  1.0), 0.0, 1.0)).rgb;
  c     += texture(uTex, clamp(uv + o*vec2(-1.0,  1.0), 0.0, 1.0)).rgb;
  c     += texture(uTex, clamp(uv + o*vec2(-1.0, -1.0), 0.0, 1.0)).rgb;
  c     += texture(uTex, clamp(uv + o*vec2( 1.0, -1.0), 0.0, 1.0)).rgb;
  return c * 0.25;
}
void main(){
  float d = (exp2(4.0*uAmount) - 1.0) / 15.0;   // 指数カーブ: 低値で弱く高値で一気に
  float r = 0.12 * d;
  frag = vec4(0.5 * (kawase(vUv, r) + kawase(vUv, r*2.0)), 1.0);
}`;
