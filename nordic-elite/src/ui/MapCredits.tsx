import { MAP_CREDITS } from '../data/credits.ts'

export const MapCredits = () => <ul className="plain small">
  {MAP_CREDITS.map(({ what, credit, url }) => <li key={what}><b>{what}:</b> {credit} <a href={url} target="_blank" rel="noreferrer">Lizenz</a></li>)}
</ul>
