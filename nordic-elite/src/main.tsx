import { createRoot } from 'react-dom/client'
import { AthleteLab } from './render/AthleteLab.tsx'
import { WorldLab } from './render/WorldLab.tsx'
const lab = new URLSearchParams(location.search).get('lab')
createRoot(document.getElementById('root')!).render(lab === 'world' ? <WorldLab /> : <AthleteLab />)
