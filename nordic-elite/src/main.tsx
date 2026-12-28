import { createRoot } from 'react-dom/client'
import { AthleteLab } from './render/AthleteLab.tsx'
import { WorldLab } from './render/WorldLab.tsx'
import { PlayLab } from './render/PlayLab.tsx'
import { RaceLab } from './render/RaceLab.tsx'
const lab = new URLSearchParams(location.search).get('lab')
createRoot(document.getElementById('root')!).render(lab === 'world' ? <WorldLab /> : lab === 'play' ? <PlayLab /> : lab === 'race' ? <RaceLab /> : <AthleteLab />)
