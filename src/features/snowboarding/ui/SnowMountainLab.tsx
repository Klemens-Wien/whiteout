import { SnowMountainScene } from '../../../scenes/snow-mountain/SnowMountainScene'

// The production atmosphere, streaming terrain and chase camera are the subject; they replace the neutral LabStage.
export function SnowMountainLab() {
  return <div style={{ position: 'fixed', inset: 0 }}><SnowMountainScene /></div>
}
