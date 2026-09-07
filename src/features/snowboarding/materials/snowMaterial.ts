import { MeshStandardMaterial } from 'three'

export function makeSnowMaterial() {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: .91, metalness: .02 })
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vSnowPosition;\n' + shader.vertexShader
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnowPosition = (modelMatrix * vec4(position, 1.0)).xyz;')
    shader.fragmentShader = 'varying vec3 vSnowPosition;\n' + shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float grain = fract(sin(dot(vSnowPosition.xz * 38.0, vec2(12.9898,78.233))) * 43758.5453);
      float groom = sin(vSnowPosition.x * 31.0) * 0.018;
      float broad = sin(vSnowPosition.x * .07 + vSnowPosition.z * .09) * .025;
      diffuseColor.rgb *= .965 + grain * .065 + groom + broad;
    `)
  }
  material.customProgramCacheKey = () => 'whiteout-snow-1'
  return material
}
