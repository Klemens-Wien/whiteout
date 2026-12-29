/** Line symbols of the main menu on a 24 x 24 grid. */
const PATH = {
  play: 'M8 5l11 7-11 7z',
  career: 'M4 19h5v-5h5V9h6M14.5 5H20v5.5',
  cup: 'M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0zM7.5 6H4.5a3.2 3.2 0 0 0 3.2 4M16.5 6h3a3.2 3.2 0 0 1-3.2 4M12 14v4M8.5 20h7',
  quick: 'M13 3L5.5 13.5H11L10 21l8-11h-5.6z',
  team: 'M9 11.2a3.1 3.1 0 1 0 0-6.2 3.1 3.1 0 0 0 0 6.2zM3 19.5c0-3.3 2.6-5.5 6-5.5s6 2.2 6 5.5M16 11a2.7 2.7 0 1 0-.6-5.3M17 14.2c2.4.5 4 2.5 4 5.3',
  athletes: 'M12 11.5a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4zM4.8 20c.3-3.8 3.3-6 7.2-6s6.9 2.2 7.2 6',
  venues: 'M2.5 19.5h19M4 19.5L10.2 7l3.6 6.2 2.2-3 4.3 9.3',
  stats: 'M4.5 20v-6.5M9.5 20V9M14.5 20v-8M19.5 20V4.5',
  settings: 'M4 7.5h9M17.5 7.5H20M4 16.5h2.5M11 16.5h9M15.2 9.7a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zM8.8 18.7a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z',
}
export type NavIconId = keyof typeof PATH
export const NavIcon = ({ id }: { id: NavIconId }) => <svg className="navicon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATH[id]} /></svg>
