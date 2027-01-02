'use client';
import { useEffect, useRef, useState, useSyncExternalStore, useId } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Sun,
  Moon,
  Pause,
  Play,
  MoveHorizontal,
  ArrowUpRight,
} from 'lucide-react';
import Arrival from './arrival';
const subscribe = (callback) => {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
};
const snapshot = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export default function RoomViewer({
  occupants = 1,
  interactiveChoice = false,
  compact = false,
  immersive = false,
}) {
  const host = useRef(null),
    model = useRef(null),
    descriptionId = useId();
  const [sharing, setSharing] = useState(occupants > 1),
    [night, setNight] = useState(true),
    [playing, setPlaying] = useState(true),
    [phase, setPhase] = useState('loading'),
    [retry, setRetry] = useState(0),
    [flat, setFlat] = useState(false),
    [view, setView] = useState('overview'),
    [replay, setReplay] = useState(0);
  const reduced = useSyncExternalStore(subscribe, snapshot, () => true);
  useEffect(() => {
    if (flat) return;
    let alive = true,
      started = false,
      visible = false,
      handle = null;
    const element = host.current;
    const fail = () => {
      if (alive) {
        handle?.dispose();
        handle = null;
        model.current = null;
        setPhase('fallback');
      }
    };
    async function start() {
      if (started) return;
      started = true;
      try {
        if (navigator.connection?.saveData) {
          setPhase('fallback');
          return;
        }
        const [three, geometry, scene] = await Promise.all([
          import('three'),
          import('three/addons/geometries/RoundedBoxGeometry.js'),
          import('./scene.mjs'),
        ]);
        if (!alive) return;
        handle = scene.createRoomScene(three, geometry.RoundedBoxGeometry, element, {
          occupants: sharing ? 2 : 1,
          onFailure: fail,
        });
        model.current = handle;
        handle.setVisible(visible);
        setPhase('ready');
      } catch {
        fail();
      }
    }
    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[0].isIntersecting;
        handle?.setVisible(visible);
        if (visible) start();
      },
      { rootMargin: '100px' },
    );
    observer.observe(element);
    return () => {
      alive = false;
      observer.disconnect();
      handle?.dispose();
      model.current = null;
    };
  }, [sharing, retry, flat]);
  useEffect(() => {
    model.current?.setMood(night);
    model.current?.setMotion(playing && !reduced, reduced);
  }, [night, playing, reduced, phase]);
  useEffect(() => {
    model.current?.setView(view);
  }, [view, phase]);
  function changeRoom(value) {
    if (value === sharing) return;
    setPhase(flat ? 'illustration' : 'loading');
    setSharing(value);
  }
  return (
    <div
      className={`room-viewer ${compact ? 'compact' : ''} ${immersive ? 'immersive' : ''} ${night ? 'room-night' : ''}`}
    >
      {immersive && <Arrival key={replay} replay={replay > 0} ready={phase !== 'loading'} />}
      <div
        className="room-stage"
        role="group"
        aria-label="Interactive architectural space"
        aria-describedby={descriptionId}
      >
        <Image
          className={`room-fallback ${phase === 'ready' ? 'room-hidden' : ''}`}
          src={sharing ? '/images/architectural-plan-shared.svg' : '/images/architectural-plan.svg'}
          alt="Top-view architectural concept with a bedroom and living area."
          fill
          sizes="(max-width: 700px) 100vw, 900px"
          priority={!compact}
        />
        <div ref={host} className={`room-canvas ${phase === 'ready' ? 'room-visible' : ''}`} />
      </div>
      <div className="room-topline">
        <span>
          <i /> THE SPATIAL EDIT / {sharing ? '02' : '01'}
        </span>
        <div className="room-mood" aria-label="Scene lighting">
          <button
            type="button"
            aria-pressed={!night}
            aria-label="Day lighting"
            onClick={() => setNight(false)}
          >
            <Sun size={16} />
          </button>
          <button
            type="button"
            aria-pressed={night}
            aria-label="Evening lighting"
            onClick={() => setNight(true)}
          >
            <Moon size={16} />
          </button>
        </div>
      </div>
      <div className="room-view-tabs" aria-label="Camera views">
        {[
          ['overview', 'Full space'],
          ['bedroom', 'Bedroom'],
          ['living', 'Living area'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={view === value}
            disabled={phase !== 'ready'}
            onClick={() => setView(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="room-control-row">
        <span className="room-drag">
          <MoveHorizontal size={16} />
          {phase === 'ready'
            ? 'Drag to explore'
            : phase === 'loading'
              ? 'Preparing the space…'
              : 'Architectural illustration'}
        </span>
        <div className="room-buttons">
          <button
            type="button"
            disabled={phase !== 'ready'}
            aria-label="Rotate room left"
            onClick={() => model.current?.rotate(-0.2)}
          >
            <ArrowLeft size={16} />
          </button>
          <button
            type="button"
            disabled={phase !== 'ready'}
            aria-label="Reset room view"
            onClick={() => {
              setView('overview');
              model.current?.reset();
            }}
          >
            <RotateCcw size={15} />
          </button>
          <button
            type="button"
            disabled={phase !== 'ready'}
            aria-label="Rotate room right"
            onClick={() => model.current?.rotate(0.2)}
          >
            <ArrowRight size={16} />
          </button>
          {!reduced && (
            <button
              type="button"
              disabled={phase !== 'ready'}
              aria-label={playing ? 'Pause room motion' : 'Play room motion'}
              onClick={() => setPlaying(!playing)}
            >
              {playing ? <Pause size={14} /> : <Play size={14} />}
            </button>
          )}
        </div>
      </div>
      {interactiveChoice && (
        <div className="room-choice">
          <div>
            <button type="button" aria-pressed={!sharing} onClick={() => changeRoom(false)}>
              <span>01</span> Private space
            </button>
            <button type="button" aria-pressed={sharing} onClick={() => changeRoom(true)}>
              <span>02</span> Shared space
            </button>
          </div>
          <Link
            href={`/explore?type=${encodeURIComponent(sharing ? 'Shared room' : 'Private room')}`}
            aria-label={sharing ? 'Find shared rooms' : 'Find private rooms'}
          >
            <ArrowUpRight size={21} />
          </Link>
        </div>
      )}
      <p className="room-disclaimer" id={descriptionId}>
        Architectural concept ·{' '}
        {compact ? 'not this property’s floor plan' : 'explore actual listings below'}.{' '}
        <button
          type="button"
          onClick={() => {
            setPhase(flat ? 'loading' : 'illustration');
            setFlat(!flat);
          }}
        >
          {flat ? 'Enable 3D' : '2D mode'}
        </button>
        {immersive && (
          <>
            {' '}
            ·{' '}
            <button type="button" data-replay-intro onClick={() => setReplay((n) => n + 1)}>
              Replay intro
            </button>
          </>
        )}
        {phase === 'fallback' && (
          <>
            <span role="status"> 3D unavailable on this device. </span>
            <button
              type="button"
              onClick={() => {
                setPhase('loading');
                setRetry((n) => n + 1);
              }}
            >
              Retry 3D
            </button>
          </>
        )}
      </p>
    </div>
  );
}
