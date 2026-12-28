import { useState } from 'react'
import { director } from '../../game/director.ts'
import { PAD_BUTTON_NAME, keyName, type Action } from '../../input/actions.ts'
import { activePad } from '../../input/gamepad.ts'
import { config } from '../../input/input.ts'
import type { PushScheme } from '../../sim/stroke.ts'
import { useTick } from '../kit.tsx'
import { ActionButton } from './ActionButton.tsx'
import { buttonView } from './cue.ts'
import { Glyph, type GlyphName } from './glyphs.tsx'
import { padKind, piecesOf, type PieceId } from './layout.ts'

const ACTION_OF: Record<PieceId, Action | null> = { push: 'push', fast: 'faster', sprint: 'sprint', curve: 'curve', second: 'second', brake: 'brake', pace: null }
const SHORT: Record<string, string> = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'Umschalt', ShiftRight: 'Umschalt' }
const shortKey = (action: Action) => { const code = config.keys[action][0]; return code ? SHORT[code] ?? keyName(code) : '' }
const shortPad = (action: Action) => { const index = config.pad[action][0]; return index === undefined ? '' : PAD_BUTTON_NAME[index]!.split(' / ')[0]! }

/** Keyboard and gamepad see the same buttons as touch, as a legend that lights up. */
export function KeyDock({ scene, scheme }: { scene: 'jump' | 'race'; scheme: PushScheme }) {
  const [gamepad, setGamepad] = useState(false), name = gamepad ? shortPad : shortKey
  useTick(() => { const found = activePad() !== null; if (found !== gamepad) setGamepad(found) })
  const steer: [Action, GlyphName, string][] = scene === 'jump'
    ? [['left', 'left', 'Links'], ['right', 'right', 'Rechts'], ['up', 'up', 'Vorlage'], ['down', 'down', 'Rücklage']]
    : [['left', 'left', 'Links'], ['right', 'right', 'Rechts'], ['brake', 'brake', 'Bremse']]
  return <>
    <ul className="dock dl">{steer.map(([action, glyph, label]) => <li key={action}><Glyph name={glyph} /><small>{label}</small>{(!gamepad || action === 'brake') && <kbd>{name(action)}</kbd>}</li>)}{gamepad && <li><small>Linker Stick</small></li>}</ul>
    <ul className="dock dr">{piecesOf(padKind(scene, scheme), scheme).filter((piece) => piece.key && piece.id !== 'brake').toReversed().map((piece) => <li key={piece.id}><ActionButton id={piece.id} read={() => buttonView(piece.id, director.jump, director.race)} big={piece.id === 'push'} /><kbd>{name(ACTION_OF[piece.id]!)}</kbd></li>)}</ul>
  </>
}
