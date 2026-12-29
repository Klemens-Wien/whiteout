import { useGame } from '../../state/store.ts'
import { preset } from '../Quick.tsx'
import { Icon } from '../kit.tsx'
import { placeArt } from './PlacePicker.tsx'

/** The ski flying event: opens the quick start with everything set as on 27 February 2026. */
export function Feature() {
  const go = useGame((s) => s.go)
  const open = () => { preset({ venue: 'kulm', hill: 0, format: 'compact', weather: 'auto', cup: 'world' }); go('quick') }
  return <button type="button" className="feature" id="kulm" onClick={open}>
    <img src={placeArt('kulm_wide')} alt="" decoding="async" />
    <span><b>Skifliegen am Kulm</b><small>Ein Flug von der HS 235, danach 7,5 km im Auslauf. So lief am 27. Februar 2026 das erste Kombinations-Skifliegen im Weltcup.</small></span><Icon i="next" />
  </button>
}
