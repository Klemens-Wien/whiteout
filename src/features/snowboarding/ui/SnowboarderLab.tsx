import { LabStage } from '../../../scenes/lab-stage/LabStage'
import { Snowboarder } from '../entities/Snowboarder'

export function SnowboarderLab() {
  const view = new URLSearchParams(window.location.search).get('view')
  const position: [number, number, number] = view === 'side' ? [4, 1.8, 0] : view === 'back' ? [0, 1.8, -4] : [2.4, 2, 3.5]
  return <LabStage camera={{ position, fov: 35 }} orbit={{ target: [0, .9, 0] }} groundSize={15} environment perf={false} post="lean"><Snowboarder inspection /></LabStage>
}
