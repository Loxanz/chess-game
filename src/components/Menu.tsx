import type { Difficulty } from '../engine/ai'
import { DIFFICULTY_DESCRIPTIONS, DIFFICULTY_LABELS } from '../engine/ai'
import './Menu.css'

export type MenuView = 'home' | 'computer' | 'online'

interface MenuProps {
  view: MenuView
  difficulty: Difficulty
  playerColor: 'w' | 'b'
  roomInput: string
  onlineError: string | null
  connecting: boolean
  onViewChange: (view: MenuView) => void
  onDifficulty: (d: Difficulty) => void
  onColor: (c: 'w' | 'b') => void
  onRoomInput: (v: string) => void
  onStartComputer: () => void
  onCreateRoom: () => void
  onJoinRoom: () => void
}

const DIFFICULTIES: Difficulty[] = ['easy', 'mid', 'hard', 'grandmaster']

export function Menu({
  view,
  difficulty,
  playerColor,
  roomInput,
  onlineError,
  connecting,
  onViewChange,
  onDifficulty,
  onColor,
  onRoomInput,
  onStartComputer,
  onCreateRoom,
  onJoinRoom,
}: MenuProps) {
  return (
    <div className="menu">
      <div className="menu-hero">
        <p className="brand">Kingswood</p>
        <h1 className="headline">Chess</h1>
        <p className="tagline">Play the machine, or challenge a friend across the board.</p>
      </div>

      {view === 'home' && (
        <div className="menu-actions">
          <button type="button" className="btn primary large" onClick={() => onViewChange('computer')}>
            Play Computer
          </button>
          <button type="button" className="btn secondary large" onClick={() => onViewChange('online')}>
            Play Online
          </button>
        </div>
      )}

      {view === 'computer' && (
        <div className="menu-panel">
          <button type="button" className="btn ghost back" onClick={() => onViewChange('home')}>
            ← Back
          </button>
          <h2>Choose opponent</h2>

          <div className="diff-grid">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                className={`diff-card ${difficulty === d ? 'active' : ''}`}
                onClick={() => onDifficulty(d)}
              >
                <span className="diff-name">{DIFFICULTY_LABELS[d]}</span>
                <span className="diff-desc">{DIFFICULTY_DESCRIPTIONS[d]}</span>
              </button>
            ))}
          </div>

          <h3 className="subhead">Your color</h3>
          <div className="color-row">
            <button
              type="button"
              className={`color-btn ${playerColor === 'w' ? 'active' : ''}`}
              onClick={() => onColor('w')}
            >
              White
            </button>
            <button
              type="button"
              className={`color-btn ${playerColor === 'b' ? 'active' : ''}`}
              onClick={() => onColor('b')}
            >
              Black
            </button>
          </div>

          <button type="button" className="btn primary large" onClick={onStartComputer}>
            Start game
          </button>
        </div>
      )}

      {view === 'online' && (
        <div className="menu-panel">
          <button type="button" className="btn ghost back" onClick={() => onViewChange('home')}>
            ← Back
          </button>
          <h2>Online match</h2>
          <p className="online-hint">Create a room and share the code, or join a friend’s game.</p>

          <h3 className="subhead">Your color (host)</h3>
          <div className="color-row">
            <button
              type="button"
              className={`color-btn ${playerColor === 'w' ? 'active' : ''}`}
              onClick={() => onColor('w')}
            >
              White
            </button>
            <button
              type="button"
              className={`color-btn ${playerColor === 'b' ? 'active' : ''}`}
              onClick={() => onColor('b')}
            >
              Black
            </button>
          </div>

          <button
            type="button"
            className="btn primary large"
            onClick={onCreateRoom}
            disabled={connecting}
          >
            {connecting ? 'Connecting…' : 'Create room'}
          </button>

          <div className="divider">
            <span>or join</span>
          </div>

          <div className="join-row">
            <input
              className="room-input"
              value={roomInput}
              onChange={(e) => onRoomInput(e.target.value.toUpperCase())}
              placeholder="ROOM CODE"
              maxLength={6}
              spellCheck={false}
            />
            <button
              type="button"
              className="btn secondary"
              onClick={onJoinRoom}
              disabled={connecting || roomInput.length < 4}
            >
              Join
            </button>
          </div>

          {onlineError && <p className="error-text">{onlineError}</p>}
        </div>
      )}
    </div>
  )
}
