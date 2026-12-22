import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import {
  HOLD_MS,
  LESSON,
  NODES,
  NOTES,
  SCENES,
  TODAY,
  WORD_MS,
  XP,
  words,
  type Beat,
  type CheckScene,
  type CodeScene,
  type NodeId,
} from './dishaData'

type View = 'today' | 'lesson'
type Tab = 'watch' | 'notes'
type Run = 'idle' | 'running' | 'done'

const SPEEDS = [1, 1.5, 2]
const DONE = SCENES.length
const CHECK = SCENES.findIndex((s) => s.kind === 'check')
const CODE = SCENES.findIndex((s) => s.kind === 'code')
const checkScene = SCENES[CHECK] as CheckScene
const codeScene = SCENES[CODE] as CodeScene

const nodeIndex = (id: NodeId) => NODES.findIndex((n) => n.id === id)
const nodeLabel = (id: NodeId) => NODES[nodeIndex(id)].label
/** The centre of a node's column, as a percentage of the diagram's width. */
const centre = (id: NodeId) => `${(nodeIndex(id) + 0.5) * (100 / NODES.length)}%`

// ------------------------------------------------------------------ icons

const PATHS = {
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z',
  next: 'M6 6l8.5 6L6 18zM16 6h2v12h-2z',
  prev: 'M18 6L9.5 12 18 18zM6 6h2v12H6z',
  flame: 'M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.2 1-3.6 2.2-4.6.2 1.6 1 2.6 2 3C11 9 11.2 6 12 3z',
  bolt: 'M13 3L5.5 13.5H11L10 21l7.5-10.5H12z',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9-4.3-4.1 5.9-.8z',
  book: 'M4.5 5.5c2.5-1 5-1 7.5.5v13c-2.5-1.5-5-1.5-7.5-.5zM19.5 5.5c-2.5-1-5-1-7.5.5v13c2.5-1.5 5-1.5 7.5-.5z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  captions: 'M3.5 6.5h17v11h-17zM10.5 10.2a2.2 2.2 0 1 0 0 3.6M16.5 10.2a2.2 2.2 0 1 0 0 3.6',
  hand: 'M8 11V6.5a1.5 1.5 0 0 1 3 0V11m0-1.5v-4a1.5 1.5 0 0 1 3 0v4m0 0V7a1.5 1.5 0 0 1 3 0v6.5c0 3.6-2.4 6.5-6 6.5-2.6 0-4-1.4-5.5-3.6L4.3 13a1.5 1.5 0 0 1 2.5-1.6L8 13',
}

const FILLED = new Set(['play', 'pause', 'next', 'prev', 'flame', 'bolt', 'star'])

function Icon({ name, size = 18 }: { name: keyof typeof PATHS; size?: number }) {
  const filled = FILLED.has(name)
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="dd-icon">
      <path
        d={PATHS[name]}
        fill={filled ? 'currentColor' : 'none'}
        stroke={filled ? 'none' : 'currentColor'}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// ------------------------------------------------------------------ code

const TOKENS = /(#.*$)|("[^"]*")|\b(if|in|def|return|for|import|True|False|None)\b|\b(\d+(?:\.\d+)?)\b/gm
const TOKEN_CLASS = ['dd-c', 'dd-s', 'dd-k', 'dd-n']

/** A small Python highlighter: comments, strings, keywords and numbers. */
function highlight(src: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const m of src.matchAll(TOKENS)) {
    const at = m.index ?? 0
    if (at > last) out.push(src.slice(last, at))
    const kind = [1, 2, 3, 4].find((g) => m[g] !== undefined) ?? 1
    out.push(
      <span key={at} className={TOKEN_CLASS[kind - 1]}>
        {m[0]}
      </span>,
    )
    last = at + m[0].length
  }
  out.push(src.slice(last))
  return out
}

// ------------------------------------------------------------------ diagram

function describe(beat: Beat): string {
  if (beat.packet) {
    const { from, to, label } = beat.packet
    return `${nodeLabel(from)} sends "${label}" to ${nodeLabel(to)}`
  }
  return `${beat.focus.map(nodeLabel).join(', ')} highlighted`
}

/** Four boxes in a row; the line being spoken lights some up and sends a packet between two of them. */
function Flow({ beat, id, reduced }: { beat: Beat; id: string; reduced: boolean }) {
  const focus = new Set(beat.focus)
  const pk = beat.packet
  const hop = pk ? Math.min(nodeIndex(pk.from), nodeIndex(pk.to)) : -1
  return (
    <div className="dd-flow" role="img" aria-label={`Diagram: ${describe(beat)}`} data-reduced={reduced}>
      <div className="dd-nodes">
        {NODES.map((n, i) => (
          <div key={n.id} className="dd-node" data-focus={focus.has(n.id)}>
            {i < NODES.length - 1 && (
              <span className="dd-wire" data-on={hop === i || (focus.has(n.id) && focus.has(NODES[i + 1].id))} />
            )}
            <strong>{n.label}</strong>
            <span>{n.sub}</span>
          </div>
        ))}
      </div>
      <div className="dd-lane">
        {pk && (
          <span
            key={id}
            className="dd-packet"
            data-dir={nodeIndex(pk.to) > nodeIndex(pk.from) ? 'right' : 'left'}
            style={{ '--from': centre(pk.from), '--to': centre(pk.to) } as CSSProperties}
          >
            <i />
            {pk.label}
          </span>
        )}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ demo

/**
 * A working miniature of Disha on one sample lesson: Today with streak and XP, then a video-like player whose
 * captions advance word by word with an animated diagram, two "Your turn" scenes and a done screen. There is no
 * audio and the code's output is worked out ahead of time; nothing is downloaded or sent anywhere.
 */
export default function DishaDemo({ reduced }: { reduced: boolean }) {
  const [view, setView] = useState<View>('today')
  const [tab, setTab] = useState<Tab>('watch')
  const [scene, setScene] = useState(0)
  const [beat, setBeat] = useState(0)
  const [word, setWord] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [earned, setEarned] = useState<Set<number>>(() => new Set())
  const [checkFirst, setCheckFirst] = useState<number | null>(null)
  const [checkPick, setCheckPick] = useState<number | null>(null)
  const [guess, setGuess] = useState<number | null>(null)
  const [run, setRun] = useState<Run>('idle')
  const [finished, setFinished] = useState(false)
  const [banked, setBanked] = useState(0)
  const [doneToday, setDoneToday] = useState(false)

  const root = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const prompt = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)
  const runTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // ---- XP and today's numbers
  const firstTryXp =
    (checkFirst === checkScene.answer ? XP.firstTry : 0) + (run === 'done' && guess === codeScene.answer ? XP.firstTry : 0)
  const scenesXp = earned.size * XP.scene
  const finishXp = finished ? XP.finish : 0
  const lessonXp = scenesXp + firstTryXp + finishXp
  const todayXp = banked + lessonXp
  const totalXp = TODAY.totalXp + todayXp
  const level = Math.floor(totalXp / TODAY.perLevel) + 1
  const levelBefore = Math.floor((TODAY.totalXp + banked) / TODAY.perLevel) + 1
  const intoLevel = totalXp % TODAY.perLevel
  const streak = TODAY.streak + (doneToday ? 1 : 0)
  const lessonsDone = TODAY.lessonsDone + (doneToday ? 1 : 0)
  const goalPct = Math.min(1, todayXp / TODAY.goal)

  const current = SCENES[scene]
  const flowBeat = current?.kind === 'flow' ? current.beats[beat] : undefined

  const answered = (i: number) => {
    const s = SCENES[i]
    if (s.kind === 'check') return checkPick === s.answer
    if (s.kind === 'code') return run === 'done'
    return true
  }

  const goTo = (i: number) => {
    setScene(i)
    setBeat(0)
    setWord(0)
    if (SCENES[i]?.kind !== 'flow') setPlaying(false)
  }

  const next = () => {
    if (scene >= DONE) return
    if (answered(scene)) setEarned((e) => new Set(e).add(scene))
    if (scene === DONE - 1) {
      setFinished(true)
      setDoneToday(true)
      setPlaying(false)
      setScene(DONE)
      return
    }
    goTo(scene + 1)
  }
  /** Continue from a "Your turn" scene: the video picks up again if a played scene follows. */
  const resume = () => {
    next()
    if (SCENES[scene + 1]?.kind === 'flow') setPlaying(true)
  }
  const prev = () => goTo(Math.max(0, scene - 1))

  // The timer reads the latest `next`, whatever render scheduled it.
  const nextRef = useRef(next)
  useEffect(() => {
    nextRef.current = next
  })

  // Timed playback: one word at a time, a pause after each line, then the next line or scene.
  useEffect(() => {
    if (view !== 'lesson' || tab !== 'watch' || !playing || !flowBeat || current?.kind !== 'flow') return
    const count = words(flowBeat.text).length
    const last = word >= count - 1
    const t = setTimeout(
      () => {
        if (!last) setWord((w) => w + 1)
        else if (beat < current.beats.length - 1) {
          setBeat((b) => b + 1)
          setWord(0)
        } else nextRef.current()
      },
      (last ? WORD_MS + HOLD_MS : WORD_MS) / speed,
    )
    return () => clearTimeout(t)
  }, [view, tab, playing, scene, beat, word, speed, flowBeat, current])

  // Focus the new view's heading after a move, but never on first load.
  useEffect(() => {
    if (moved.current) heading.current?.focus()
  }, [view])

  // When the video stops for a "Your turn" scene or the end, take focus there if it was in the demo.
  useEffect(() => {
    if (SCENES[scene]?.kind === 'flow') return
    const active = document.activeElement
    if (active === document.body || (active && root.current?.contains(active))) prompt.current?.focus()
  }, [scene])

  useEffect(() => () => clearTimeout(runTimer.current), [])

  const go = (v: View) => {
    moved.current = true
    if (v === 'today') setPlaying(false)
    setView(v)
  }

  const resetLesson = () => {
    setBanked((b) => b + lessonXp)
    setEarned(new Set())
    setCheckFirst(null)
    setCheckPick(null)
    setGuess(null)
    setRun('idle')
    setFinished(false)
  }

  const play = () => {
    if (finished) resetLesson()
    if (finished || scene >= DONE) goTo(0)
    setTab('watch')
    setPlaying(true)
    // Already in the lesson (Watch again): the pressed button goes away, so keep focus on the lesson.
    if (view === 'lesson') heading.current?.focus()
    go('lesson')
  }

  const pick = (i: number) => {
    if (checkPick === checkScene.answer) return
    setCheckPick(i)
    if (checkFirst === null) setCheckFirst(i)
  }

  const runCode = () => {
    if (guess === null || run !== 'idle') return
    if (reduced) {
      setRun('done')
      return
    }
    setRun('running')
    runTimer.current = setTimeout(() => setRun('done'), 600)
  }

  const cycleSpeed = () => setSpeed((s) => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length])

  // ---- what each segment of the progress bar shows
  const fill = (i: number) => {
    if (i < scene) return 1
    if (i > scene || !current) return 0
    if (current.kind !== 'flow') return answered(i) ? 1 : 0
    const count = words(current.beats[beat].text).length
    return (beat + (word + 1) / count) / current.beats.length
  }

  const spoken =
    scene >= DONE
      ? `Lesson done. ${lessonXp} XP earned.`
      : current.kind === 'flow'
        ? current.beats[beat].text
        : current.kind === 'check'
          ? `Your turn. ${current.prompt}`
          : 'Your turn. Guess what the code prints, then run it.'

  // ------------------------------------------------------------------ views

  const ring = 2 * Math.PI * 15

  const today = (
    <div className="dd-today">
      <p className="dd-eyebrow">Today</p>
      <h3 ref={heading} tabIndex={-1} className="dd-h">
        {doneToday ? 'Nice work today' : 'Welcome back'}
      </h3>
      <p className="dd-sub">
        {todayXp >= TODAY.goal ? "Today's goal is done." : `${TODAY.goal - todayXp} XP to today's goal`}
      </p>

      <section className="dd-hero" aria-labelledby="dd-hero-title">
        <div>
          <p className="dd-eyebrow">{doneToday ? 'Done today' : `Up next · Week ${LESSON.week}`}</p>
          <p className="dd-module">{LESSON.module}</p>
          <h4 id="dd-hero-title">{LESSON.title}</h4>
          <p className="dd-meta">
            {SCENES.length} scenes · {LESSON.minutes} min
          </p>
          <div className="dd-hero-actions">
            <button type="button" className="dd-btn dd-btn-big" onClick={play}>
              <Icon name="play" size={16} /> {doneToday ? 'Watch again' : 'Play'}
            </button>
            <button
              type="button"
              className="dd-link"
              onClick={() => {
                setTab('notes')
                setPlaying(false)
                go('lesson')
              }}
            >
              Read notes
            </button>
          </div>
        </div>
        <button
          type="button"
          className="dd-bigplay"
          aria-label={`Play ${LESSON.title}`}
          onClick={play}
          data-reduced={reduced}
        >
          <Icon name="play" size={34} />
        </button>
      </section>

      <ul className="dd-stats" aria-label="Your progress">
        <li>
          <span className="dd-stat-ico">
            <Icon name="flame" />
          </span>
          <span>
            <b>{streak}</b> day streak
          </span>
        </li>
        <li>
          <svg className="dd-ring" viewBox="0 0 36 36" aria-hidden="true">
            <circle cx="18" cy="18" r="15" />
            <circle
              cx="18"
              cy="18"
              r="15"
              className="dd-ring-on"
              strokeDasharray={ring}
              strokeDashoffset={ring * (1 - goalPct)}
            />
          </svg>
          <span>
            <b>
              {todayXp}/{TODAY.goal}
            </b>{' '}
            XP today
          </span>
        </li>
        <li>
          <span className="dd-stat-ico dd-stat-star">
            <Icon name="star" />
          </span>
          <span>
            <b>Level {level}</b>
            <span
              className="dd-bar-mini"
              role="progressbar"
              aria-label={`Level ${level} progress`}
              aria-valuemin={0}
              aria-valuemax={TODAY.perLevel}
              aria-valuenow={intoLevel}
            >
              <i style={{ width: `${intoLevel}%` }} />
            </span>
          </span>
        </li>
        <li>
          <span className="dd-stat-ico">
            <Icon name="book" />
          </span>
          <span>
            <b>
              {lessonsDone}/{TODAY.lessons}
            </b>{' '}
            lessons done
          </span>
        </li>
      </ul>
    </div>
  )

  let stage: ReactNode
  if (scene >= DONE) {
    stage = (
      <div className="dd-done">
        <span className="dd-done-badge" data-reduced={reduced}>
          <Icon name="check" size={30} />
        </span>
        <h4 ref={prompt} tabIndex={-1}>
          Lesson done
        </h4>
        <p className="dd-done-xp">+{lessonXp} XP</p>
        <ul>
          <li>
            Scenes watched <b>+{scenesXp}</b>
          </li>
          <li>
            Right first time <b>+{firstTryXp}</b>
          </li>
          <li>
            Lesson finished <b>+{finishXp}</b>
          </li>
        </ul>
        {level > levelBefore && <p className="dd-levelup">Level {level} reached</p>}
        <div className="dd-done-actions">
          <button type="button" className="dd-btn" onClick={() => go('today')}>
            Back to Today
          </button>
          <button type="button" className="dd-btn dd-btn-ghost" onClick={play}>
            Watch again
          </button>
        </div>
      </div>
    )
  } else if (current.kind === 'flow') {
    stage = <Flow beat={current.beats[beat]} id={`${scene}-${beat}`} reduced={reduced} />
  } else if (current.kind === 'check') {
    const right = checkPick === current.answer
    stage = (
      <div className="dd-turn">
        <h4 ref={prompt} tabIndex={-1}>
          {current.prompt}
        </h4>
        <div className="dd-options" role="group" aria-label={current.prompt}>
          {current.options.map((o, i) => (
            <button
              key={o}
              type="button"
              className="dd-option"
              aria-pressed={checkPick === i}
              data-state={checkPick === i ? (right ? 'right' : 'wrong') : undefined}
              onClick={() => pick(i)}
            >
              <span className="dd-letter">{checkPick === i && right ? <Icon name="check" size={14} /> : 'ABC'[i]}</span>
              {o}
            </button>
          ))}
        </div>
        <div role="status" className="dd-feedback-slot">
          {checkPick !== null && (
            <p className={right ? 'dd-feedback dd-right' : 'dd-feedback dd-wrong'}>
              <b>
                {!right ? 'Not quite. Try again.' : checkFirst === current.answer ? `Right first time. +${XP.firstTry} XP` : 'Right.'}
              </b>
              {right && ` ${current.why}`}
            </p>
          )}
        </div>
        <button type="button" className="dd-btn dd-continue" disabled={!right} onClick={resume}>
          Continue
        </button>
      </div>
    )
  } else {
    const right = guess === current.answer
    stage = (
      <div className="dd-turn dd-turn-code">
        <div className="dd-runner">
          <div className="dd-runner-bar">
            <span>Python</span>
            <button type="button" className="dd-btn" onClick={runCode} disabled={guess === null || run !== 'idle'}>
              {run === 'running' ? 'Running' : 'Run'}
            </button>
          </div>
          <pre className="dd-code" aria-label="Example code" tabIndex={0}>
            <code>{highlight(current.code)}</code>
          </pre>
          {run !== 'idle' && (
            <div className="dd-out" role="region" aria-label="Output">
              <pre>{run === 'running' ? 'Running…' : current.output}</pre>
            </div>
          )}
        </div>
        <div className="dd-guess">
          <p className="dd-eyebrow">Guess first</p>
          <h4 ref={prompt} tabIndex={-1}>
            {current.prompt}
          </h4>
          <div className="dd-options" role="group" aria-label="Your guess">
            {current.options.map((o, i) => (
              <button
                key={o}
                type="button"
                className="dd-option dd-option-code"
                aria-pressed={guess === i}
                disabled={run !== 'idle'}
                data-state={run === 'done' && guess === i ? (right ? 'right' : 'wrong') : undefined}
                onClick={() => setGuess(i)}
              >
                <span className="dd-letter">{'ABC'[i]}</span>
                <code>{o}</code>
              </button>
            ))}
          </div>
          <div role="status" className="dd-feedback-slot">
            {run === 'done' ? (
              <p className={right ? 'dd-feedback dd-right' : 'dd-feedback dd-wrong'}>
                <b>{right ? `Right first time. +${XP.firstTry} XP` : 'Not this time.'}</b> {current.why}
              </p>
            ) : (
              <p className="dd-hint">{guess === null ? 'Pick a guess, then press Run.' : 'Now press Run.'}</p>
            )}
          </div>
          <button type="button" className="dd-btn dd-continue" disabled={run !== 'done'} onClick={next}>
            Finish lesson
          </button>
        </div>
      </div>
    )
  }

  const caption =
    flowBeat !== undefined ? (
      <p className="dd-cap" aria-hidden="true">
        {words(flowBeat.text).map((w, i) => (
          <span key={i} className={i < word ? 'said' : i === word ? 'now' : undefined}>
            {w}{' '}
          </span>
        ))}
      </p>
    ) : (
      <p className="dd-cap dd-cap-quiet" aria-hidden="true">
        {scene >= DONE ? 'That is the lesson. Your XP is saved to today.' : 'Your turn. The video waits for you.'}
      </p>
    )

  const isTurn = current !== undefined && current.kind !== 'flow'

  const lesson = (
    <div className="dd-lesson">
      <p className="dd-crumb">Learn · {LESSON.module}</p>
      <div className="dd-lesson-head">
        <div>
          <h3 ref={heading} tabIndex={-1} className="dd-h">
            {LESSON.title}
          </h3>
          <p className="dd-meta">
            {SCENES.length} scenes · {LESSON.minutes} min · Week {LESSON.week}
          </p>
        </div>
        <div className="dd-tabs" role="group" aria-label="Lesson view">
          <button type="button" aria-pressed={tab === 'watch'} onClick={() => setTab('watch')}>
            <Icon name="play" size={14} /> Watch
          </button>
          <button
            type="button"
            aria-pressed={tab === 'notes'}
            onClick={() => {
              setTab('notes')
              setPlaying(false)
            }}
          >
            <Icon name="book" size={14} /> Notes
          </button>
        </div>
      </div>

      {tab === 'notes' ? (
        <article className="dd-notes" aria-label="Written notes">
          {NOTES.map((n) => (
            <p key={n}>{n}</p>
          ))}
        </article>
      ) : (
        <section className="dd-player" aria-label="Lesson player">
          <div className="dd-scene-head">
            <span className="dd-chip">
              <b>{Math.min(scene + 1, DONE)}</b> {scene >= DONE ? 'All scenes watched' : current.title}
            </span>
            {isTurn && (
              <span className="dd-turn-badge">
                <Icon name="hand" size={14} /> Your turn
              </span>
            )}
          </div>
          <div className="dd-stage">{stage}</div>
          {caption}
          <p className="sr-only" aria-live="polite">
            {spoken}
          </p>
          <div className="dd-segs">
            {SCENES.map((s, i) => (
              <button
                key={s.title}
                type="button"
                className="dd-seg"
                data-turn={s.kind !== 'flow'}
                aria-label={`Scene ${i + 1} of ${SCENES.length}: ${s.title}`}
                aria-current={i === scene ? 'step' : undefined}
                onClick={() => goTo(i)}
              >
                <i style={{ width: `${fill(i) * 100}%` }} />
              </button>
            ))}
          </div>
          <div className="dd-controls">
            <button type="button" className="dd-ctl" aria-label="Previous scene" onClick={prev} disabled={scene === 0}>
              <Icon name="prev" />
            </button>
            <button
              type="button"
              className="dd-ctl dd-ctl-play"
              aria-label={playing ? 'Pause' : 'Play'}
              onClick={() => setPlaying((p) => !p)}
              disabled={isTurn || scene >= DONE}
            >
              <Icon name={playing ? 'pause' : 'play'} size={20} />
            </button>
            <button type="button" className="dd-ctl" aria-label="Next scene" onClick={next} disabled={scene >= DONE}>
              <Icon name="next" />
            </button>
            <span className="dd-count">
              {Math.min(scene + 1, DONE)} / {SCENES.length}
            </span>
            <span className="dd-xp">
              <Icon name="bolt" size={13} /> {lessonXp} XP<span className="sr-only"> earned in this lesson</span>
            </span>
            <span className="dd-voice" title="The real course plays a recorded voice. This demo shows captions only.">
              <Icon name="captions" size={16} />
              <span className="dd-voice-long">Captions only in this demo</span>
              <span className="dd-voice-short">Captions only</span>
            </span>
            <button type="button" className="dd-ctl dd-speed" aria-label={`Speed ${speed}x`} onClick={cycleSpeed}>
              {speed}x
            </button>
          </div>
        </section>
      )}
    </div>
  )

  const path = view === 'today' ? 'today' : 'learn / tool-use'

  return (
    <div
      ref={root}
      className="dd"
      role="region"
      aria-label="Disha, interactive demo with a sample lesson"
      data-reduced={reduced}
    >
      <div className="dd-window">
        <div className="dd-bar" aria-hidden="true">
          <i />
          <i />
          <i />
          <span>disha / {path}</span>
        </div>
        <div className="dd-top">
          <strong className="dd-brand">
            <span lang="mr">दिशा</span> Disha
          </strong>
          <nav className="dd-nav" aria-label="Disha">
            <button type="button" aria-current={view === 'today' ? 'page' : undefined} onClick={() => go('today')}>
              Today
            </button>
            <button
              type="button"
              aria-current={view === 'lesson' ? 'page' : undefined}
              onClick={() => go('lesson')}
            >
              Learn
            </button>
          </nav>
          <span className="dd-pills">
            <span>
              <Icon name="flame" size={14} /> {streak}
              <span className="sr-only"> day streak,</span>
            </span>
            <span>
              <Icon name="bolt" size={14} /> {todayXp}
              <span className="sr-only"> XP today</span>
            </span>
          </span>
        </div>
        <div className="dd-main" key={view}>
          {view === 'today' ? today : lesson}
        </div>
      </div>
    </div>
  )
}
