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
const subscribe = (callback) => {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
};
const snapshot = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export default function RoomViewer({ occupants = 1, interactiveChoice = false, compact = false }) {
  const host = useRef(null),
    model = useRef(null),
    descriptionId = useId();
  const [sharing, setSharing] = useState(occupants > 1),
    [night, setNight] = useState(false),
    [playing, setPlaying] = useState(true),
    [phase, setPhase] = useState('loading'),
    [retry, setRetry] = useState(0),
    [flat, setFlat] = useState(false);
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
        // Opt out of automatic GPU work for Save-Data connections. The illustration remains.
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
  function changeRoom(value) {
    if (value === sharing) return;
    setPhase(flat ? 'illustration' : 'loading');
    setSharing(value);
  }
  return (
    <div className={`room-viewer ${compact ? 'compact' : ''} ${night ? 'room-night' : ''}`}>
      <div className="room-topline">
        <span>
          <i /> THE EVERYDAY, REIMAGINED
        </span>
        <div className="room-mood" aria-label="Scene lighting">
          <button
            type="button"
            aria-pressed={!night}
            aria-label="Day lighting"
            onClick={() => setNight(false)}
          >
            <Sun size={15} />
          </button>
          <button
            type="button"
            aria-pressed={night}
            aria-label="Evening lighting"
            onClick={() => setNight(true)}
          >
            <Moon size={15} />
          </button>
        </div>
      </div>
      <div
        className="room-stage"
        role="group"
        aria-label="Interactive room concept"
        aria-describedby={descriptionId}
      >
        <Image
          className={`room-fallback ${phase === 'ready' ? 'room-hidden' : ''}`}
          src={sharing ? '/images/room-concept-shared.svg' : '/images/room-concept.svg'}
          alt="Illustrated isometric room with a bed, arched window, desk and plant."
          fill
          sizes="(max-width: 700px) 100vw, 600px"
          priority={!compact}
        />
        <div ref={host} className={`room-canvas ${phase === 'ready' ? 'room-visible' : ''}`} />
        <span className="room-sticker">
          <span>good light.</span>
          <em>better beginnings.</em>
        </span>
        <span className="room-orbit" aria-hidden="true" />
      </div>
      <div className="room-control-row">
        <span className="room-drag">
          <MoveHorizontal size={15} />
          {phase === 'ready'
            ? 'Drag to look around'
            : phase === 'loading'
              ? 'Opening your little world…'
              : 'Illustrated preview'}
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
            onClick={() => model.current?.reset()}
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
              A space of my own
            </button>
            <button type="button" aria-pressed={sharing} onClick={() => changeRoom(true)}>
              Room for two
            </button>
          </div>
          <Link
            href={`/explore?type=${encodeURIComponent(sharing ? 'Shared room' : 'Private room')}`}
            aria-label={sharing ? 'Find shared rooms' : 'Find private rooms'}
          >
            <ArrowUpRight size={20} />
          </Link>
        </div>
      )}
      <p className="room-disclaimer" id={descriptionId}>
        Concept illustration ·{' '}
        {compact ? 'not this property’s floor plan' : 'find real listings below'}.{' '}
        <button
          type="button"
          onClick={() => {
            setPhase(flat ? 'loading' : 'illustration');
            setFlat(!flat);
          }}
        >
          {flat ? 'Enable 3D' : 'Use illustration'}
        </button>{' '}
        {phase === 'fallback' && (
          <>
            <span role="status">3D is unavailable on this connection or device. </span>
            <button
              type="button"
              onClick={() => {
                setPhase('loading');
                setRetry((n) => n + 1);
              }}
            >
              Try 3D again
            </button>
          </>
        )}
      </p>
    </div>
  );
}
