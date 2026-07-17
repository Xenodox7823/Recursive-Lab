'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  RotateCcw,
  HelpCircle,
  Layers,
  Shuffle,
  Download,
  Maximize2,
  Minimize2,
  BookOpen,
  Cpu,
  ArrowRight,
  History,
  FileText,
  Code,
  Info,
  Award,
  ChevronRight,
  Eye,
  Keyboard,
  Clock,
  Sparkles,
  CheckCircle,
} from 'lucide-react';
import {
  generateTimeline,
  buildCallTree,
  assignCallTreeCoords,
  getOptimalMove,
  TimelineStep,
  CallNode,
  DiskState,
  StackFrame,
} from '../lib/hanoi';

const getNowTimestamp = () => Date.now();

// --- PURE HELPERS DEFINED OUTSIDE TO SATISFY LINTER ---
const getSpeedMs = (speed: 'v-slow' | 'slow' | 'normal' | 'fast' | 'instant') => {
  switch (speed) {
    case 'v-slow':
      return 3000;
    case 'slow':
      return 1800;
    case 'normal':
      return 1000;
    case 'fast':
      return 400;
    case 'instant':
      return 80;
  }
};

const generateColors = (diskCount: number, seed = 0) => {
  const colors = [];
  const baseHue = Math.floor((seed * 137.5) % 360);
  for (let i = 0; i < diskCount; i++) {
    const hue = (baseHue + i * (360 / diskCount)) % 360;
    colors.push(`hsl(${hue}, 85%, 55%)`);
  }
  return colors;
};

export default function HanoiTutor() {
  // --- STATE ---
  const [n, setN] = useState<number>(3);
  const [mode, setMode] = useState<'manual' | 'auto' | 'education'>('education');
  const [speed, setSpeed] = useState<'v-slow' | 'slow' | 'normal' | 'fast' | 'instant'>('normal');
  const [languageMode, setLanguageMode] = useState<'english' | 'terms' | 'teacher'>('teacher');
  const [isPseudocode, setIsPseudocode] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);
  const [showRecursionTree, setShowRecursionTree] = useState<boolean>(true);


  // Auto/Education Timeline State
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // Manual Play State
  const [manualDisks, setManualDisks] = useState<DiskState>(() => ({
    A: [3, 2, 1],
    B: [],
    C: [],
  }));
  const [selectedPeg, setSelectedPeg] = useState<'A' | 'B' | 'C' | null>(null);
  const [manualMoveCount, setManualMoveCount] = useState<number>(0);
  const [manualHistory, setManualHistory] = useState<DiskState[]>(() => [
    {
      A: [3, 2, 1],
      B: [],
      C: [],
    }
  ]);
  const [manualHistoryIndex, setManualHistoryIndex] = useState<number>(0);
  const [manualStartTime, setManualStartTime] = useState<number | null>(null);
  const [manualElapsedTime, setManualElapsedTime] = useState<number>(0);
  const [manualIsSolved, setManualIsSolved] = useState<boolean>(false);
  const [activeHint, setActiveHint] = useState<{ from: string; to: string } | null>(null);

  // Disk Colors Seed
  const [colorSeed, setColorSeed] = useState<number>(0);

  // Refs for tracking fullscreen and playing intervals
  const containerRef = useRef<HTMLDivElement>(null);
  const playIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // --- DERIVED RECURSION STATE via useMemo ---
  const timeline = React.useMemo(() => generateTimeline(n), [n]);

  const callTree = React.useMemo(() => {
    if (n <= 5) {
      const tree = buildCallTree(n, 'A', 'C', 'B');
      const state = { count: 0 };
      assignCallTreeCoords(tree, 0, state);
      return tree;
    }
    return null;
  }, [n]);

  const { treeWidth, treeHeight } = React.useMemo(() => {
    if (n <= 5) {
      const totalNodes = Math.pow(2, n) - 1;
      const spacingX = 40;
      const spacingY = 65;
      return {
        treeWidth: (totalNodes - 1) * spacingX + 80,
        treeHeight: n * spacingY + 60,
      };
    }
    return { treeWidth: 600, treeHeight: 300 };
  }, [n]);

  const diskColors = React.useMemo(() => {
    return generateColors(n, colorSeed);
  }, [n, colorSeed]);

  const randomizeColors = () => {
    setColorSeed((s) => s + 1);
  };

  // --- REINITIALIZE GAMEPLAY STATE ON N CHANGE ---
  useEffect(() => {
    const initialManual: DiskState = {
      A: Array.from({ length: n }, (_, i) => n - i),
      B: [],
      C: [],
    };

    // Use requestAnimationFrame to defer state setting and avoid render-phase cascaded triggers
    const handle = requestAnimationFrame(() => {
      setCurrentStepIndex(0);
      setIsPlaying(false);
      setManualDisks(initialManual);
      setManualMoveCount(0);
      setManualHistory([initialManual]);
      setManualHistoryIndex(0);
      setSelectedPeg(null);
      setManualStartTime(null);
      setManualElapsedTime(0);
      setManualIsSolved(false);
      setActiveHint(null);
    });

    return () => cancelAnimationFrame(handle);
  }, [n]);

  // --- AUTOPLAY LOOP ---
  useEffect(() => {
    if (playIntervalRef.current) clearInterval(playIntervalRef.current);

    if (isPlaying && (mode === 'auto' || mode === 'education')) {
      playIntervalRef.current = setInterval(() => {
        setCurrentStepIndex((prev) => {
          if (prev < timeline.length - 1) {
            return prev + 1;
          } else {
            setIsPlaying(false);
            return prev;
          }
        });
      }, getSpeedMs(speed));
    }

    return () => {
      if (playIntervalRef.current) clearInterval(playIntervalRef.current);
    };
  }, [isPlaying, timeline, speed, mode]);

  // --- TIMER FOR MANUAL PLAY ---
  useEffect(() => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);

    if (mode === 'manual' && manualStartTime !== null && !manualIsSolved) {
      timerIntervalRef.current = setInterval(() => {
        setManualElapsedTime(Math.floor((Date.now() - manualStartTime) / 1000));
      }, 1000);
    }

    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [mode, manualStartTime, manualIsSolved]);

  // --- FULLSCREEN EVENT SYNC ---
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  // --- TIMELINE CONTROLS ---
  const handleNextStep = () => {
    setIsPlaying(false);
    if (currentStepIndex < timeline.length - 1) {
      setCurrentStepIndex((prev) => prev + 1);
    }
  };

  const handlePrevStep = () => {
    setIsPlaying(false);
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  };

  const handleResetTimeline = () => {
    setIsPlaying(false);
    setCurrentStepIndex(0);
  };

  // --- MANUAL PLAY LOGIC ---
  const handlePegSelection = (peg: 'A' | 'B' | 'C') => {
    if (manualIsSolved) return;

    // Start timer on first move
    if (manualStartTime === null) {
      setManualStartTime(getNowTimestamp());
    }

    if (selectedPeg === null) {
      // Select top disk from peg
      if (manualDisks[peg].length === 0) return; // empty peg
      setSelectedPeg(peg);
      setActiveHint(null);
    } else {
      const fromPeg = selectedPeg;
      setSelectedPeg(null);

      if (fromPeg === peg) {
        // Deselect if clicking the same peg
        return;
      }

      // Validate move
      const diskToMove = manualDisks[fromPeg][manualDisks[fromPeg].length - 1];
      const topTargetDisk = manualDisks[peg][manualDisks[peg].length - 1];

      if (topTargetDisk !== undefined && topTargetDisk < diskToMove) {
        // Invalid Move (larger disk on smaller disk)
        // Trigger a simple shake alert visual effect
        alertInvalidMove();
        return;
      }

      // Execute Move
      const updatedDisks = {
        A: [...manualDisks.A],
        B: [...manualDisks.B],
        C: [...manualDisks.C],
      };
      const popped = updatedDisks[fromPeg].pop()!;
      updatedDisks[peg].push(popped);

      const nextHistory = manualHistory.slice(0, manualHistoryIndex + 1);
      nextHistory.push(updatedDisks);

      setManualDisks(updatedDisks);
      setManualMoveCount((prev) => prev + 1);
      setManualHistory(nextHistory);
      setManualHistoryIndex(nextHistory.length - 1);
      setActiveHint(null);

      // Check success: all disks on Peg C (or even Peg B, but Peg C is our default solve target)
      if (updatedDisks.C.length === n) {
        setManualIsSolved(true);
      }
    }
  };

  const alertInvalidMove = () => {
    // We can show a temporary notification on screen
    const element = document.getElementById('board-container');
    if (element) {
      element.classList.add('animate-shake');
      setTimeout(() => element.classList.remove('animate-shake'), 400);
    }
  };

  const handleUndo = () => {
    if (manualHistoryIndex > 0) {
      const newIdx = manualHistoryIndex - 1;
      setManualHistoryIndex(newIdx);
      setManualDisks(manualHistory[newIdx]);
      setManualMoveCount((prev) => prev - 1);
      setSelectedPeg(null);
      setActiveHint(null);
    }
  };

  const handleRedo = () => {
    if (manualHistoryIndex < manualHistory.length - 1) {
      const newIdx = manualHistoryIndex + 1;
      setManualHistoryIndex(newIdx);
      setManualDisks(manualHistory[newIdx]);
      setManualMoveCount((prev) => prev + 1);
      setSelectedPeg(null);
      setActiveHint(null);
    }
  };

  const resetManualGame = () => {
    const initialDisks: DiskState = {
      A: Array.from({ length: n }, (_, i) => n - i),
      B: [],
      C: [],
    };
    setManualDisks(initialDisks);
    setManualMoveCount(0);
    setManualHistory([initialDisks]);
    setManualHistoryIndex(0);
    setSelectedPeg(null);
    setManualStartTime(null);
    setManualElapsedTime(0);
    setManualIsSolved(false);
    setActiveHint(null);
  };

  const provideHint = () => {
    // Convert current disks configuration into the linear positions array
    const positions = new Array(n);
    for (let d = 1; d <= n; d++) {
      if (manualDisks.A.includes(d)) positions[d - 1] = 0;
      else if (manualDisks.B.includes(d)) positions[d - 1] = 1;
      else if (manualDisks.C.includes(d)) positions[d - 1] = 2;
    }

    const optimalMove = getOptimalMove(positions, n, 2); // default target peg is C (index 2)
    if (optimalMove !== null) {
      const pegMap = ['A', 'B', 'C'];
      setActiveHint({
        from: pegMap[optimalMove.from],
        to: pegMap[optimalMove.to],
      });
    }
  };

  // --- FULLSCREEN CONTROLLER ---
  const toggleFullscreen = () => {
    if (!containerRef.current) return;

    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch((err) => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false));
    }
  };

  // --- KEYBOARD SHORTCUTS ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Avoid triggering when user is in input fields
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          if (mode === 'manual') {
            resetManualGame();
          } else {
            setIsPlaying((prev) => !prev);
          }
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (mode !== 'manual') handleNextStep();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          if (mode !== 'manual') handlePrevStep();
          break;
        case 'KeyR':
          e.preventDefault();
          if (mode === 'manual') resetManualGame();
          else handleResetTimeline();
          break;
        case 'KeyF':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'KeyM':
          e.preventDefault();
          setMode((prev) => (prev === 'education' ? 'manual' : prev === 'manual' ? 'auto' : 'education'));
          break;
        case 'Digit1':
          if (mode === 'manual') handlePegSelection('A');
          break;
        case 'Digit2':
          if (mode === 'manual') handlePegSelection('B');
          break;
        case 'Digit3':
          if (mode === 'manual') handlePegSelection('C');
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, timeline, currentStepIndex]);

  // --- EXPORT TOOLS ---
  const downloadFile = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportMoveList = () => {
    const moves = timeline
      .filter((step) => step.moveDetails)
      .map((step, idx) => {
        const m = step.moveDetails!;
        return `${idx + 1}. Move disk ${m.disk} from Peg ${m.from} to Peg ${m.to}`;
      });
    const content = `TOWER OF HANOI (N = ${n}) OPTIMAL MOVE LIST\n` +
      `Minimum moves required: ${Math.pow(2, n) - 1}\n\n` +
      moves.join('\n');
    downloadFile(content, `hanoi_moves_n${n}.txt`);
  };

  const exportExecutionLog = () => {
    const logs = timeline.map((step) => {
      const activeFrame = step.stack[step.stack.length - 1];
      const activeFrameDesc = activeFrame
        ? `solveHanoi(n=${activeFrame.n}, ${activeFrame.source}, ${activeFrame.target}, auxiliary=${activeFrame.auxiliary})`
        : 'None';
      const stackStr = step.stack
        .map((f) => `solveHanoi(n=${f.n}, src=${f.source}, tgt=${f.target}, status=${f.status})`)
        .join(' -> ');

      return `[Step ${step.stepIndex}] Line: ${step.line}\n` +
        `Active Frame: ${activeFrameDesc}\n` +
        `Stack (size ${step.vars.stackSize}): ${stackStr || 'Empty'}\n` +
        `Narration: ${step.explanation[languageMode]}\n` +
        `Disk State A: [${step.diskState.A.join(', ')}] | B: [${step.diskState.B.join(', ')}] | C: [${step.diskState.C.join(', ')}]\n` +
        `------------------------------------------------------------------------`;
    });

    const content = `TOWER OF HANOI (N = ${n}) RECURSIVE DEBUGGER LOG\n` +
      `Total execution steps recorded: ${timeline.length}\n` +
      `Language Narration Mode: ${languageMode.toUpperCase()}\n\n` +
      logs.join('\n');
    downloadFile(content, `hanoi_recursion_log_n${n}.txt`);
  };

  // --- SAVE & LOAD SESSION ---
  const saveSession = () => {
    const sessionData = {
      n,
      mode,
      currentStepIndex,
      languageMode,
      speed,
      manualDisks,
      manualMoveCount,
      manualElapsedTime,
      manualHistory,
      manualHistoryIndex,
    };
    const content = JSON.stringify(sessionData, null, 2);
    downloadFile(content, `hanoi_session_n${n}.json`);
  };

  const handleSessionFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.n) setN(parsed.n);
        if (parsed.mode) setMode(parsed.mode);
        if (parsed.currentStepIndex !== undefined) setCurrentStepIndex(parsed.currentStepIndex);
        if (parsed.languageMode) setLanguageMode(parsed.languageMode);
        if (parsed.speed) setSpeed(parsed.speed);
        if (parsed.manualDisks) setManualDisks(parsed.manualDisks);
        if (parsed.manualMoveCount !== undefined) setManualMoveCount(parsed.manualMoveCount);
        if (parsed.manualElapsedTime !== undefined) {
          setManualElapsedTime(parsed.manualElapsedTime);
          setManualStartTime(Date.now() - parsed.manualElapsedTime * 1000);
        }
        if (parsed.manualHistory) setManualHistory(parsed.manualHistory);
        if (parsed.manualHistoryIndex !== undefined) setManualHistoryIndex(parsed.manualHistoryIndex);

        // Notify user
        const toast = document.getElementById('session-alert');
        if (toast) {
          toast.classList.remove('opacity-0');
          setTimeout(() => toast.classList.add('opacity-0'), 3000);
        }
      } catch (err) {
        alert('Invalid session file structure.');
      }
    };
    reader.readAsText(file);
  };

  // --- RENDERING VARS ---
  const currentStep = timeline[currentStepIndex] || null;
  const currentDiskState = mode === 'manual' ? manualDisks : currentStep?.diskState || { A: [], B: [], C: [] };
  const currentStack = currentStep?.stack || [];
  const currentLine = currentStep?.line || 0;

  // Code definitions for visual rendering
  const jsCodeLines = [
    { num: 1, text: 'function solveHanoi(n, source, target, auxiliary) {' },
    { num: 2, text: '    if (n === 1) {' },
    { num: 3, text: '        move(source, target);' },
    { num: 4, text: '        return;' },
    { num: 5, text: '    }' },
    { num: 6, text: '    solveHanoi(n - 1, source, auxiliary, target);' },
    { num: 7, text: '    move(source, target);' },
    { num: 8, text: '    solveHanoi(n - 1, auxiliary, target, source);' },
    { num: 9, text: '}' },
  ];

  const pseudoCodeLines = [
    { num: 1, text: 'algorithm solveHanoi(n, source, target, auxiliary)' },
    { num: 2, text: '    if n is 1 then' },
    { num: 3, text: '        move disk from source to target' },
    { num: 4, text: '        exit' },
    { num: 5, text: '    end if' },
    { num: 6, text: '    solveHanoi(n - 1, source, auxiliary, target)' },
    { num: 7, text: '    move disk from source to target' },
    { num: 8, text: '    solveHanoi(n - 1, auxiliary, target, source)' },
    { num: 9, text: 'end algorithm' },
  ];

  const activeCodeLines = isPseudocode ? pseudoCodeLines : jsCodeLines;

  // Compute game completion percentage for manual play
  const totalOptimalMoves = Math.pow(2, n) - 1;
  const getCompletionPercentage = () => {
    if (mode !== 'manual') return 0;
    if (manualIsSolved) return 100;

    // Convert current disks config to position indices
    const positions = new Array(n);
    for (let d = 1; d <= n; d++) {
      if (manualDisks.A.includes(d)) positions[d - 1] = 0;
      else if (manualDisks.B.includes(d)) positions[d - 1] = 1;
      else if (manualDisks.C.includes(d)) positions[d - 1] = 2;
    }

    const optimalRemaining = getOptimalRemainingMoves(positions, n, 2);
    const percentage = Math.max(0, Math.min(100, Math.round((1 - optimalRemaining / totalOptimalMoves) * 100)));
    return percentage;
  };

  // Helper to recursively estimate optimal remaining moves from arbitrary valid state
  function getOptimalRemainingMoves(positions: number[], k: number, target: number): number {
    if (k === 0) return 0;
    const diskIdx = k - 1;
    const current = positions[diskIdx];
    if (current === target) {
      return getOptimalRemainingMoves(positions, diskIdx, target);
    }
    const auxiliary = 3 - current - target;
    // To solve, we must move smaller disks to auxiliary, which takes some remaining optimal moves, 
    // then move the largest disk (1 move), then move the smaller disks from auxiliary to target (2^(k-1) - 1 moves)
    return getOptimalRemainingMoves(positions, diskIdx, auxiliary) + 1 + (Math.pow(2, diskIdx) - 1);
  }

  // --- RECURSIVE TREE RENDERER HELPER ---
  const getTreeElements = (node: CallNode): { lines: React.ReactNode[]; circles: React.ReactNode[] } => {
    if (!node) return { lines: [], circles: [] };

    const spacingX = 40;
    const spacingY = 65;
    const nodeRadius = 15;

    const cx = (node.x ?? 0) * spacingX + 40;
    const cy = (node.y ?? 0) * spacingY + 30;

    const lines: React.ReactNode[] = [];
    const circles: React.ReactNode[] = [];

    // 1. Draw lines to children
    node.children.forEach((child) => {
      const childCx = (child.x ?? 0) * spacingX + 40;
      const childCy = (child.y ?? 0) * spacingY + 30;
      const isLineActive = currentStack.some((f) => f.path === child.id) || currentStep?.completedNodeIds.includes(child.id);

      lines.push(
        <line
          key={`line-${node.id}-${child.id}`}
          x1={cx}
          y1={cy}
          x2={childCx}
          y2={childCy}
          className={`stroke-2 transition-all duration-300 ${
            isLineActive ? 'stroke-blue-500' : 'stroke-neutral-800'
          }`}
        />
      );

      // Recursive call for child elements
      const childElements = getTreeElements(child);
      lines.push(...childElements.lines);
      circles.push(...childElements.circles);
    });

    // 2. Draw node circle & text
    const isOnStack = currentStack.some((f) => f.path === node.id);
    const isTopStack = currentStack[currentStack.length - 1]?.path === node.id;
    const isCompleted = currentStep?.completedNodeIds.includes(node.id) || false;

    let bgClass = 'fill-neutral-900 stroke-neutral-700';
    let textClass = 'fill-neutral-400';
    let pulseCircle = false;

    if (isTopStack) {
      bgClass = 'fill-blue-900 stroke-blue-400 stroke-2';
      textClass = 'fill-blue-100 font-bold';
      pulseCircle = true;
    } else if (isOnStack) {
      bgClass = 'fill-neutral-800 stroke-blue-500 stroke-2';
      textClass = 'fill-blue-300';
    } else if (isCompleted) {
      bgClass = 'fill-neutral-950 stroke-neutral-800 opacity-40';
      textClass = 'fill-neutral-600 line-through';
    }

    circles.push(
      <g key={`node-${node.id}`} className="transition-all duration-300">
        {pulseCircle && (
          <circle
            cx={cx}
            cy={cy}
            r={nodeRadius + 6}
            className="fill-none stroke-blue-500/50 stroke-1 animate-ping"
            style={{ animationDuration: '1.8s' }}
          />
        )}
        <circle cx={cx} cy={cy} r={nodeRadius} className={`transition-colors duration-300 ${bgClass}`} />
        <text
          x={cx}
          y={cy + 4}
          textAnchor="middle"
          fontSize="10"
          className={`font-mono pointer-events-none select-none ${textClass}`}
        >
          {node.n}
        </text>
        <title>{node.label}</title>
      </g>
    );

    return { lines, circles };
  };

  return (
    <div
      ref={containerRef}
      className={`min-h-screen bg-[#111111] text-neutral-100 font-sans selection:bg-blue-600/30 flex flex-col transition-all duration-300 ${
        isFullscreen ? 'p-3 justify-between' : 'p-4 md:p-6'
      }`}
    >
      {/* Session alert toast */}
      <div
        id="session-alert"
        className="fixed top-6 right-6 z-50 bg-emerald-500 text-neutral-950 px-4 py-3 rounded-lg shadow-2xl flex items-center gap-2 font-medium opacity-0 transition-all duration-300 pointer-events-none"
      >
        <Award size={18} />
        <span>Session loaded successfully!</span>
      </div>

      {/* --- HEADER BAR --- */}
      <header className="h-14 bg-[#1a1a1a] border-b border-gray-800 flex items-center justify-between px-6 shadow-md rounded-xl mb-4 shrink-0">
        <div className="flex items-center space-x-3">
          <div>
            <h1 className="text-sm md:text-base font-bold tracking-tight text-white uppercase font-sans">
              Recursion Lab <span className="text-blue-500 font-light">/ Tower of Hanoi</span>
            </h1>
          </div>
        </div>

        {/* Toolbar controls */}
        <div className="flex items-center space-x-4">
          {/* Mode Selector */}
          <div className="flex bg-[#222222] border border-gray-800 p-0.5 rounded-lg">
            <button
              onClick={() => setMode('education')}
              className={`px-3 py-1 text-[11px] font-semibold rounded transition-all duration-150 ${
                mode === 'education'
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/10'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              Education Mode
            </button>
            <button
              onClick={() => setMode('auto')}
              className={`px-3 py-1 text-[11px] font-semibold rounded transition-all duration-150 ${
                mode === 'auto'
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/10'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              Auto Solve
            </button>
            <button
              onClick={() => setMode('manual')}
              className={`px-3 py-1 text-[11px] font-semibold rounded transition-all duration-150 ${
                mode === 'manual'
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/10'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              Manual Play
            </button>
          </div>

          {/* Controls block in header */}
          <div className="hidden md:flex items-center space-x-4 border-l border-gray-800 pl-4">
            <div className="flex flex-col items-end">
              <span className="text-[9px] text-gray-500 uppercase leading-none mb-1">Disks (N: {n})</span>
              <input
                type="range"
                min="1"
                max="12"
                value={n}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(12, Number(e.target.value)));
                  setN(val);
                }}
                className="w-20 h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
            </div>

            <div className="flex flex-col items-end">
              <span className="text-[9px] text-gray-500 uppercase leading-none mb-1">Speed</span>
              <select
                value={speed}
                onChange={(e) => setSpeed(e.target.value as any)}
                className="bg-[#222222] text-[10px] border border-gray-800 text-gray-300 rounded px-1.5 py-0.5 outline-none cursor-pointer"
              >
                <option value="v-slow">Very Slow</option>
                <option value="slow">Slow</option>
                <option value="normal">Normal</option>
                <option value="fast">Fast</option>
                <option value="instant">Instant</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={randomizeColors}
              title="Randomize disk colors"
              className="p-1.5 bg-[#222222] border border-gray-800 rounded-lg hover:bg-[#2c2c2c] text-neutral-300 transition-colors"
            >
              <Shuffle size={14} />
            </button>

            <button
              onClick={toggleFullscreen}
              title="Toggle fullscreen classroom mode"
              className="p-1.5 bg-[#222222] border border-gray-800 rounded-lg hover:bg-[#2c2c2c] text-neutral-300 transition-colors"
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>

            <button
              onClick={() => setShowShortcuts(true)}
              title="Show keyboard shortcuts"
              className="p-1.5 bg-[#222222] border border-gray-800 rounded-lg hover:bg-[#2c2c2c] text-neutral-300 transition-colors"
            >
              <Keyboard size={14} />
            </button>

            {/* Settings/Export Dropdown */}
            <div className="relative group">
              <button className="flex items-center gap-1 px-2 py-1.5 bg-[#222222] border border-gray-800 rounded-lg hover:bg-[#2c2c2c] text-[11px] font-semibold text-neutral-300 transition-colors">
                <Download size={12} />
                <span className="hidden sm:inline">Logs</span>
              </button>
              <div className="absolute right-0 mt-1 w-44 bg-[#1a1a1a] border border-gray-800 rounded-lg shadow-2xl overflow-hidden hidden group-hover:block group-focus-within:block z-50">
                <button
                  onClick={exportMoveList}
                  className="w-full text-left px-3 py-2 text-[11px] text-neutral-300 hover:bg-[#2c2c2c] flex items-center gap-2 border-b border-gray-800/50"
                >
                  <ArrowRight size={12} />
                  Export Moves
                </button>
                <button
                  onClick={exportExecutionLog}
                  className="w-full text-left px-3 py-2 text-[11px] text-neutral-300 hover:bg-[#2c2c2c] flex items-center gap-2 border-b border-gray-800/50"
                >
                  <FileText size={12} />
                  Export Log
                </button>
                <button
                  onClick={saveSession}
                  className="w-full text-left px-3 py-2 text-[11px] text-neutral-300 hover:bg-[#2c2c2c] flex items-center gap-2 border-b border-gray-800/50"
                >
                  <Download size={12} />
                  Save Session
                </button>
                <label className="w-full text-left px-3 py-2 text-[11px] text-neutral-300 hover:bg-[#2c2c2c] flex items-center gap-2 cursor-pointer">
                  <History size={12} />
                  Load Session
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleSessionFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* --- MAIN DISPLAY PANELS (GRID) --- */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 mt-6 items-start">
        {/* ========================================================
            LEFT COLUMN (GRAPHICAL PUZZLE VISUALIZER)
            Occupies 5 columns on desktop
            ======================================================== */}
        <section className="lg:col-span-5 bg-[#1a1a1a] border border-gray-800 rounded-xl p-5 flex flex-col justify-between h-[380px] sm:h-[450px] relative overflow-hidden shadow-md">
          <div className="flex items-center justify-between pb-2 border-b border-gray-800 bg-[#161616] -mx-5 -mt-5 px-4 py-2 mb-3 rounded-t-xl">
            <div className="flex items-center gap-2 text-neutral-300 font-bold text-xs uppercase tracking-wider">
              <Cpu size={13} className="text-blue-500" />
              <span>Tower State Visualizer</span>
            </div>

            {/* Quick stats overlay */}
            <div className="flex items-center gap-3 text-[10px] text-gray-500 font-mono uppercase tracking-widest">
              {mode === 'manual' ? (
                <>
                  <span>
                    Moves: <span className="text-blue-400 font-bold">{manualMoveCount}</span> / {totalOptimalMoves}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock size={12} />
                    {manualElapsedTime}s
                  </span>
                </>
              ) : (
                <>
                  <span>
                    Step: <span className="text-blue-400 font-bold">{currentStepIndex}</span> / {timeline.length - 1}
                  </span>
                  <span>
                    Moves: <span className="text-blue-400 font-bold">{currentStep?.vars.moveNumber || 0}</span> /{' '}
                    {totalOptimalMoves}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Interactive board container */}
          <div
            id="board-container"
            className="flex-1 flex justify-around items-end pt-12 pb-4 relative transition-transform duration-100"
          >
            {/* Visual indicator for Hint mode */}
            {activeHint && (
              <div className="absolute top-4 bg-blue-500/10 border border-blue-500/30 text-blue-300 px-3 py-1 text-xs rounded-full flex items-center gap-1.5 animate-pulse">
                <Sparkles size={12} />
                <span>
                  Hint: Move Peg {activeHint.from} → Peg {activeHint.to}
                </span>
              </div>
            )}

            {/* Three Rods */}
            {(['A', 'B', 'C'] as const).map((pegKey) => {
              const isSelected = selectedPeg === pegKey;
              const isHintSource = activeHint?.from === pegKey;
              const isHintTarget = activeHint?.to === pegKey;

              return (
                <div
                  key={pegKey}
                  onClick={() => mode === 'manual' && handlePegSelection(pegKey)}
                  className={`w-1/3 flex flex-col items-center group cursor-pointer relative h-64 select-none ${
                    mode !== 'manual' ? 'pointer-events-none' : ''
                  }`}
                >
                  {/* Vertical Post */}
                  <div
                    className={`w-3.5 h-44 rounded-t-full transition-all duration-300 absolute bottom-6 z-0 ${
                      isSelected
                        ? 'bg-blue-400 shadow-md shadow-blue-500/40'
                        : isHintSource
                        ? 'bg-amber-400 animate-pulse shadow-md shadow-amber-500/30'
                        : isHintTarget
                        ? 'bg-emerald-400 animate-pulse shadow-md shadow-emerald-500/30'
                        : 'bg-neutral-800 group-hover:bg-neutral-700'
                    }`}
                  />

                  {/* Horizontal Base with Centered Label INSIDE - h-6 (24px) tall */}
                  <div
                    className={`h-6 w-11/12 rounded-lg absolute bottom-0 transition-colors duration-200 z-10 flex items-center justify-center border-t border-gray-800/80 ${
                      isSelected
                        ? 'bg-blue-800 border-blue-600'
                        : isHintSource
                        ? 'bg-amber-800 border-amber-600'
                        : isHintTarget
                        ? 'bg-emerald-800 border-emerald-600'
                        : 'bg-[#222222] border-t border-gray-800'
                    }`}
                  >
                    <span className="text-[10px] font-black font-mono tracking-widest text-neutral-300 z-20 pointer-events-none uppercase">
                      PEG {pegKey}
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Real-time Floating Disks with Hardware-Accelerated Translation Animations */}
            {(() => {
              const pegCenters = {
                A: '16.67%',
                B: '50%',
                C: '83.33%',
              };
              const diskHeight = Math.max(14, Math.min(26, 180 / n));

              return Array.from({ length: n }, (_, i) => i + 1).map((diskVal) => {
                // Find which peg has this disk
                let peg: 'A' | 'B' | 'C' = 'A';
                let idx = -1;
                if (currentDiskState.A.includes(diskVal)) {
                  peg = 'A';
                  idx = currentDiskState.A.indexOf(diskVal);
                } else if (currentDiskState.B.includes(diskVal)) {
                  peg = 'B';
                  idx = currentDiskState.B.indexOf(diskVal);
                } else if (currentDiskState.C.includes(diskVal)) {
                  peg = 'C';
                  idx = currentDiskState.C.indexOf(diskVal);
                }

                if (idx === -1) return null; // Guard

                const isSelectedDisk = mode === 'manual' && selectedPeg === peg && idx === currentDiskState[peg].length - 1;
                const isMoving = currentStep?.moveDetails?.disk === diskVal;

                // Disk width scaling - optimized to fit perfectly within individual peg columns without any overlap
                const widthPct = 10 + (diskVal / n) * 16;
                const diskColor = diskColors[diskVal - 1] || '#3b82f6';

                // Base bottom matches the top of the base bar (16px container padding bottom + 24px base height)
                const baseBottom = 40;
                const finalBottom = baseBottom + idx * (diskHeight + 2) + (isSelectedDisk ? 35 : 0);

                return (
                  <motion.div
                    key={`disk-${diskVal}`}
                    animate={{
                      left: pegCenters[peg],
                      bottom: `${finalBottom}px`,
                      scale: isSelectedDisk ? 1.05 : 1,
                      y: isSelectedDisk ? -5 : 0,
                    }}
                    transition={{
                      type: 'spring',
                      stiffness: speed === 'instant' ? 1200 : speed === 'fast' ? 300 : speed === 'normal' ? 180 : speed === 'slow' ? 90 : 50,
                      damping: speed === 'instant' ? 40 : speed === 'fast' ? 24 : speed === 'normal' ? 20 : speed === 'slow' ? 16 : 12,
                    }}
                    className={`absolute z-30 rounded-full shadow-lg border-t border-white/20 flex items-center justify-center font-bold text-neutral-950 font-mono select-none pointer-events-none transition-shadow ${
                      isSelectedDisk 
                        ? 'shadow-xl shadow-blue-500/40 ring-2 ring-blue-300' 
                        : isMoving 
                        ? 'ring-2 ring-white/60 shadow-xl shadow-blue-500/20' 
                        : ''
                    }`}
                    style={{
                      width: `${widthPct}%`,
                      height: `${diskHeight}px`,
                      backgroundColor: diskColor,
                      fontSize: `${Math.max(10, Math.min(13, diskHeight - 6))}px`,
                      x: '-50%',
                    }}
                  >
                    <span>{diskVal}</span>
                  </motion.div>
                );
              });
            })()}
          </div>

          {/* Game board footers & custom panels */}
          <div className="flex flex-col gap-3 pt-3 border-t border-neutral-800/40">
            {mode === 'manual' ? (
              // MANUAL CONTROLS
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 bg-[#141414] px-2.5 py-1.5 rounded-lg border border-gray-800 text-[11px]">
                  <Award size={12} className="text-amber-500" />
                  <span className="text-neutral-400">Completion:</span>
                  <span className="font-bold text-neutral-200 font-mono">{getCompletionPercentage()}%</span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={handleUndo}
                    disabled={manualHistoryIndex <= 0}
                    title="Undo move"
                    className="p-1.5 bg-[#222222] border border-gray-800 rounded-lg hover:bg-[#2c2c2c] text-neutral-300 disabled:opacity-40 transition-colors"
                  >
                    <SkipBack size={12} />
                  </button>
                  <button
                    onClick={handleRedo}
                    disabled={manualHistoryIndex >= manualHistory.length - 1}
                    title="Redo move"
                    className="p-1.5 bg-[#222222] border border-gray-800 rounded-lg hover:bg-[#2c2c2c] text-neutral-300 disabled:opacity-40 transition-colors"
                  >
                    <SkipForward size={12} />
                  </button>
                  <button
                    onClick={resetManualGame}
                    title="Reset manual game"
                    className="p-1.5 bg-[#222222] border border-gray-800 rounded-lg hover:bg-[#2c2c2c] text-neutral-300 transition-colors"
                  >
                    <RotateCcw size={12} />
                  </button>
                  <button
                    onClick={provideHint}
                    className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 rounded-lg text-[11px] font-bold text-white transition-colors shadow-md shadow-blue-500/15 ml-1 uppercase tracking-wider"
                  >
                    <HelpCircle size={11} />
                    <span>Hint</span>
                  </button>
                </div>
              </div>
            ) : (
              // AUTOMATED TIMELINE SLIDER
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px] font-mono text-gray-500 uppercase tracking-wider">
                  <span>Start</span>
                  <span className="text-blue-500">Step {currentStepIndex} / {timeline.length - 1}</span>
                  <span>Finish</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={timeline.length - 1}
                  value={currentStepIndex}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setCurrentStepIndex(Number(e.target.value));
                  }}
                  className="w-full accent-blue-600 h-1 bg-gray-800 rounded-lg cursor-pointer"
                />

                {/* Mobile-only compact playback controls inside visualizer */}
                <div className="lg:hidden flex items-center justify-center gap-4 mt-2 border-t border-neutral-800/20 pt-2">
                  <button
                    onClick={handlePrevStep}
                    disabled={currentStepIndex === 0}
                    className="p-1.5 bg-[#222222] hover:bg-[#2c2c2c] border border-gray-800 text-neutral-300 rounded disabled:opacity-45 transition-colors"
                  >
                    <SkipBack size={12} />
                  </button>

                  <button
                    onClick={() => setIsPlaying((p) => !p)}
                    className={`px-3 py-1 flex items-center gap-1.5 text-[10px] font-bold rounded shadow transition-all ${
                      isPlaying
                        ? 'bg-amber-600 hover:bg-amber-500 text-white'
                        : 'bg-blue-600 hover:bg-blue-500 text-white'
                    }`}
                  >
                    {isPlaying ? <Pause size={11} /> : <Play size={11} />}
                    <span>{isPlaying ? 'Pause' : 'Play'}</span>
                  </button>

                  <button
                    onClick={handleNextStep}
                    disabled={currentStepIndex === timeline.length - 1}
                    className="p-1.5 bg-[#222222] hover:bg-[#2c2c2c] border border-gray-800 text-neutral-300 rounded disabled:opacity-45 transition-colors"
                  >
                    <SkipForward size={12} />
                  </button>

                  <button
                    onClick={handleResetTimeline}
                    className="p-1.5 bg-[#222222] hover:bg-[#2c2c2c] border border-gray-800 text-neutral-400 hover:text-neutral-200 rounded transition-colors"
                  >
                    <RotateCcw size={12} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Winning modal overlay for manual play */}
          <AnimatePresence>
            {mode === 'manual' && manualIsSolved && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-neutral-950/90 flex flex-col items-center justify-center p-6 text-center z-40 backdrop-blur-sm"
              >
                <motion.div
                  initial={{ scale: 0.85, y: 15 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.85, y: 15 }}
                  className="bg-neutral-900 border border-neutral-800 p-6 rounded-2xl max-w-sm shadow-2xl flex flex-col items-center"
                >
                  <div className="bg-gradient-to-tr from-amber-500 to-yellow-400 p-3 rounded-full text-neutral-950 shadow-lg shadow-amber-500/20 mb-4 animate-bounce">
                    <Award size={28} />
                  </div>
                  <h3 className="text-lg font-bold text-neutral-100">Congratulations, Solver!</h3>
                  <p className="text-xs text-neutral-400 mt-2">
                    You solved the Tower of Hanoi with {n} disks in{' '}
                    <span className="text-blue-400 font-bold font-mono">{manualMoveCount}</span> moves!
                  </p>
                  <p className="text-xxs text-neutral-500 mt-1">
                    The absolute mathematical optimum is{' '}
                    <span className="text-emerald-400 font-semibold font-mono">{totalOptimalMoves}</span> moves.
                  </p>

                  <button
                    onClick={resetManualGame}
                    className="mt-5 w-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold py-2 px-4 rounded-xl shadow-lg shadow-blue-500/10 transition-colors"
                  >
                    Play Again
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* ========================================================
            CENTER COLUMN (RECURSIVE CODE & CONTROL FLOW PANEL)
            Occupies 4 columns on desktop
            ======================================================== */}
        <section className="lg:col-span-4 bg-[#1a1a1a] border border-gray-800 rounded-xl p-5 flex flex-col justify-between h-[450px] shadow-md">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b border-gray-800 bg-[#161616] -mx-5 -mt-5 px-4 py-2 mb-3 rounded-t-xl">
            <div className="flex items-center gap-2 text-neutral-300 font-bold text-xs uppercase tracking-wider">
              <Code size={13} className="text-blue-500" />
              <span>{isPseudocode ? 'Pseudocode View' : 'JavaScript Source'}</span>
            </div>

            <button
              onClick={() => setIsPseudocode((p) => !p)}
              className="px-2 py-0.5 bg-[#222222] hover:bg-[#2c2c2c] border border-gray-800 rounded text-[10px] font-semibold text-neutral-400 hover:text-neutral-200 transition-colors uppercase tracking-wider"
            >
              Toggle {isPseudocode ? 'JS' : 'Pseudo'}
            </button>
          </div>

          {/* Active Function highlight block */}
          <div className="flex-1 my-3 bg-[#141414] border border-gray-800 rounded-lg p-3 overflow-y-auto font-mono text-[11px] select-text relative">
            <div className="absolute top-2 right-2 text-[9px] bg-[#222222] border border-gray-800 px-1.5 py-0.5 rounded text-neutral-500 uppercase font-black tracking-widest pointer-events-none z-10">
              active scope
            </div>

            {activeCodeLines.map((line) => {
              const isCurrentLine = currentLine === line.num;

              // Color coordinate coding
              let lineHighlightClass = '';
              let pointerColorClass = '';

              if (isCurrentLine) {
                if (line.num === 1) {
                  lineHighlightClass = 'bg-blue-600/10 border-l-2 border-blue-500'; // enter
                  pointerColorClass = 'text-blue-400';
                } else if (line.num === 2) {
                  lineHighlightClass = 'bg-blue-600/5 border-l-2 border-blue-400'; // conditional
                  pointerColorClass = 'text-blue-400';
                } else if (line.num === 3) {
                  lineHighlightClass = 'bg-yellow-500/10 border-l-2 border-yellow-500'; // move
                  pointerColorClass = 'text-yellow-400';
                } else if (line.num === 4) {
                  lineHighlightClass = 'bg-red-500/10 border-l-2 border-red-500'; // return
                  pointerColorClass = 'text-red-400';
                } else if (line.num === 6) {
                  lineHighlightClass = 'bg-neutral-500/10 border-l-2 border-neutral-400'; // recursive call 1
                  pointerColorClass = 'text-neutral-400';
                } else if (line.num === 7) {
                  lineHighlightClass = 'bg-yellow-500/10 border-l-2 border-yellow-500'; // move recursive
                  pointerColorClass = 'text-yellow-400';
                } else if (line.num === 8) {
                  lineHighlightClass = 'bg-neutral-500/10 border-l-2 border-neutral-400'; // recursive call 2
                  pointerColorClass = 'text-neutral-400';
                } else {
                  lineHighlightClass = 'bg-neutral-500/5 border-l-2 border-neutral-400';
                  pointerColorClass = 'text-neutral-400';
                }
              }

              return (
                <div
                  key={line.num}
                  id={`code-line-${line.num}`}
                  className={`flex items-center gap-2 py-0.5 px-2 rounded-r transition-all duration-300 ${lineHighlightClass}`}
                >
                  {/* Line Number or Arrow */}
                  <span className={`w-4 text-right select-none text-[10px] font-black ${pointerColorClass || 'text-neutral-700'}`}>
                    {isCurrentLine ? '▶' : line.num}
                  </span>

                  {/* Code Line String */}
                  <pre
                    className={`whitespace-pre transition-colors duration-300 ${
                      isCurrentLine ? 'text-neutral-100 font-bold' : 'text-neutral-500'
                    }`}
                  >
                    {line.text}
                  </pre>
                </div>
              );
            })}
          </div>

          {/* Visual Function Flow Arrows */}
          <div className="border-t border-gray-800/80 pt-2.5">
            <h4 className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1.5">
              Execution Flow Control
            </h4>
            <div className="grid grid-cols-5 gap-1 items-center bg-[#141414] p-2 rounded-lg border border-gray-800">
              <div className="flex flex-col items-center">
                <span className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-1">Caller</span>
                <div
                  className={`w-9 h-9 rounded-md flex items-center justify-center border text-[10px] font-mono transition-all duration-300 ${
                    currentStack.length > 1
                      ? 'bg-[#222222] border-gray-800 text-gray-400'
                      : 'bg-blue-950/20 border-blue-600/50 text-blue-400 shadow-md shadow-blue-500/5'
                  }`}
                >
                  Parent
                </div>
              </div>

              {/* Enter/Call Arrow */}
              <div className="flex flex-col items-center">
                <div className="h-3 flex items-center justify-center">
                  <ArrowRight
                    size={12}
                    className={`transition-all duration-300 ${
                      currentStep?.flowArrow === 'call' || currentStep?.flowArrow === 'enter'
                        ? 'text-blue-400 translate-x-0.5 scale-110 animate-pulse'
                        : 'text-neutral-800'
                    }`}
                  />
                </div>
                <span className="text-[8px] text-neutral-600 font-mono mt-0.5">call/enter</span>
              </div>

              <div className="flex flex-col items-center">
                <span className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-1">Active</span>
                <div
                  className={`w-9 h-9 rounded-md flex items-center justify-center border text-[10px] font-mono transition-all duration-300 ${
                    currentStack.length > 0
                      ? 'bg-blue-950/30 border-blue-500/40 text-blue-300 shadow-md shadow-blue-500/10'
                      : 'bg-[#141414] border-gray-800 text-gray-600'
                  }`}
                >
                  Child
                </div>
              </div>

              {/* Return/Resume Arrow */}
              <div className="flex flex-col items-center">
                <div className="h-3 flex items-center justify-center">
                  <ArrowRight
                    size={12}
                    className={`rotate-180 transition-all duration-300 ${
                      currentStep?.flowArrow === 'return' || currentStep?.flowArrow === 'resume'
                        ? 'text-emerald-400 -translate-x-0.5 scale-110 animate-pulse'
                        : 'text-neutral-800'
                    }`}
                  />
                </div>
                <span className="text-[8px] text-neutral-600 font-mono mt-0.5">ret/resume</span>
              </div>

              <div className="flex flex-col items-center">
                <span className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-1">State</span>
                <div className="text-center font-mono leading-none h-9 flex items-center justify-center">
                  {currentStep?.flowArrow === 'suspend' ? (
                    <span className="text-red-400 text-[10px] font-bold animate-pulse">PAUSED</span>
                  ) : currentStack.length > 1 ? (
                    <span className="text-blue-400 text-[10px] font-semibold">NESTED</span>
                  ) : currentStack.length === 1 ? (
                    <span className="text-blue-400 text-[10px] font-semibold">ROOT</span>
                  ) : (
                    <span className="text-neutral-600 text-[10px]">IDLE</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================
            RIGHT COLUMN (CALL STACK & RECURSION TREE PANELS)
            Occupies 3 columns on desktop
            ======================================================== */}
        <section className="lg:col-span-3 bg-[#1a1a1a] border border-gray-800 rounded-xl p-5 flex flex-col justify-between h-[450px] shadow-md">
          {/* Header tabs */}
          <div className="flex items-center justify-between pb-2 border-b border-gray-800 bg-[#161616] -mx-5 -mt-5 px-4 py-2 mb-3 rounded-t-xl">
            <span className="text-neutral-300 font-bold text-xs flex items-center gap-2 uppercase tracking-wider">
              <Layers size={13} className="text-blue-500" />
              <span>Call Stack & Tree</span>
            </span>

            {n <= 5 && (
              <button
                onClick={() => setShowRecursionTree((t) => !t)}
                className="px-2 py-0.5 bg-[#222222] hover:bg-[#2c2c2c] border border-gray-800 rounded text-[10px] font-semibold text-neutral-400 hover:text-neutral-200 transition-colors uppercase tracking-wider"
              >
                {showRecursionTree ? 'Stack' : 'Tree'}
              </button>
            )}
          </div>

          {/* Core Panel Content */}
          <div className="flex-1 my-3 overflow-y-auto relative flex flex-col">
            {showRecursionTree && n <= 5 && callTree ? (
              // RECURSION TREE DRAWING
              <div className="flex-1 overflow-hidden rounded-lg bg-[#141414] p-4 border border-gray-800 relative flex flex-col justify-center items-center min-h-0">
                <div className="absolute top-1.5 left-2.5 text-[8px] text-neutral-500 uppercase font-bold tracking-widest select-none pointer-events-none">
                  Recursion Tree View
                </div>

                <svg
                  viewBox={`0 0 ${treeWidth} ${treeHeight}`}
                  className="w-full h-full max-h-full select-none"
                  preserveAspectRatio="xMidYMid meet"
                >
                  {(() => {
                    const { lines, circles } = getTreeElements(callTree);
                    return (
                      <>
                        {lines}
                        {circles}
                      </>
                    );
                  })()}
                </svg>
              </div>
            ) : (
              // CALL STACK VISUALIZATION
              <div className="flex-1 flex flex-col-reverse justify-end gap-2 bg-[#141414] rounded-lg p-3 border border-gray-800 overflow-y-auto relative min-h-0">
                <div className="absolute top-2 left-3 text-[9px] bg-[#222222] border border-gray-800 px-1.5 py-0.5 rounded text-neutral-500 uppercase font-black tracking-widest pointer-events-none z-10">
                  Stack Depth: {currentStack.length}
                </div>

                {currentStack.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-4 text-center">
                    <CheckCircle className="text-neutral-700 mb-2" size={24} />
                    <p className="text-[10px] text-neutral-500 font-mono">Stack is currently empty.</p>
                  </div>
                ) : (
                  <div className="flex flex-col-reverse gap-1.5 pt-8 overflow-y-auto pr-1">
                    <AnimatePresence initial={false}>
                      {currentStack.map((frame, index) => {
                        const isActive = index === currentStack.length - 1;
                        const isSuspended = frame.status === 'suspended';
                        const isReturning = frame.status === 'returning';

                        let accentBorder = 'border-gray-800 bg-[#161616]';
                        let textClass = 'text-neutral-400';
                        let tagLabel = 'Suspended';
                        let tagClass = 'bg-[#222222] text-neutral-500 border border-gray-800';

                        if (isActive) {
                          accentBorder = 'border-blue-500/50 bg-blue-950/20 ring-1 ring-blue-500/10';
                          textClass = 'text-blue-100 font-bold';
                          tagLabel = 'Active';
                          tagClass = 'bg-blue-600/20 text-blue-400 font-black border border-blue-500/30';
                        } else if (isReturning) {
                          accentBorder = 'border-emerald-500 bg-emerald-950/20';
                          textClass = 'text-emerald-300';
                          tagLabel = 'Returning';
                          tagClass = 'bg-emerald-600/20 text-emerald-400 font-black border border-emerald-500/30';
                        } else if (isSuspended) {
                          accentBorder = 'border-gray-800/80 bg-[#141414]';
                          textClass = 'text-neutral-500';
                          tagLabel = 'Suspended';
                          tagClass = 'bg-[#1c1c1c] text-neutral-500 border border-gray-800/50';
                        }

                        return (
                          <motion.div
                            key={frame.id}
                            initial={{ opacity: 0, y: -15, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            transition={{ duration: 0.2 }}
                            className={`border rounded-lg p-2.5 flex flex-col gap-1 shadow transition-colors ${accentBorder}`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] text-neutral-500 font-bold font-mono">
                                FRAME #{index}
                              </span>
                              <span className={`text-[8px] uppercase tracking-widest px-1.5 py-0.5 rounded font-black ${tagClass}`}>
                                {tagLabel}
                              </span>
                            </div>

                            <div className={`font-mono text-xs select-all mt-0.5 ${textClass}`}>
                              solveHanoi(
                              <span className="text-blue-400">{frame.n}</span>, {frame.source},{' '}
                              {frame.target}, {frame.auxiliary})
                            </div>

                            {/* Variable state breakdown inside stack frame */}
                            <div className="grid grid-cols-4 gap-1 mt-1 pt-1.5 border-t border-gray-800/60 text-[9px] font-mono text-neutral-500">
                              <div>
                                n:{' '}
                                <span className={isActive ? 'text-blue-300 font-bold' : 'text-neutral-400'}>
                                  {frame.n}
                                </span>
                              </div>
                              <div>
                                src:{' '}
                                <span className={isActive ? 'text-neutral-200' : 'text-neutral-400'}>
                                  {frame.source}
                                </span>
                              </div>
                              <div>
                                tgt:{' '}
                                <span className={isActive ? 'text-neutral-200' : 'text-neutral-400'}>
                                  {frame.target}
                                </span>
                              </div>
                              <div>
                                line:{' '}
                                <span className={isActive ? 'text-blue-400 font-bold' : 'text-neutral-400'}>
                                  {frame.line}
                                </span>
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Visual indicators mapping */}
          <div className="border-t border-gray-800/80 pt-2.5 flex flex-wrap justify-between items-center gap-2">
            <span className="text-[10px] font-black text-neutral-500 uppercase tracking-widest">
              State Key
            </span>
            <div className="flex flex-wrap gap-2 text-[9px] font-mono">
              <span className="flex items-center gap-1 text-blue-400">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" /> Active
              </span>
              <span className="flex items-center gap-1 text-neutral-500">
                <span className="w-1.5 h-1.5 rounded-full bg-[#3c3c3c]" /> Paused
              </span>
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Return
              </span>
              <span className="flex items-center gap-1 text-yellow-400">
                <span className="w-1.5 h-1.5 rounded-full bg-yellow-400" /> Move
              </span>
            </div>
          </div>
        </section>
      </main>

      {/* ========================================================
          BOTTOM ROW (EXPLANATION & TIMELINE PLAYER CONTROLS)
          ======================================================== */}
      <footer className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT BOTTOM PANEL (NARRATIVE EXPLANATION) - 8 columns */}
        <section className="lg:col-span-8 bg-[#1a1a1a] border border-gray-800 rounded-xl p-5 flex flex-col justify-between min-h-[190px] shadow-md">
          <div className="flex items-center justify-between pb-2 border-b border-gray-800 bg-[#161616] -mx-5 -mt-5 px-4 py-2 mb-3 rounded-t-xl">
            <div className="flex items-center gap-2">
              <BookOpen size={13} className="text-blue-500" />
              <span className="text-neutral-300 font-bold text-xs uppercase tracking-wider">Educational Narration</span>
            </div>

            {/* Language Mode Selector */}
            <div className="flex bg-[#141414] border border-gray-800 p-0.5 rounded">
              {(['english', 'terms', 'teacher'] as const).map((lang) => (
                <button
                  key={lang}
                  onClick={() => setLanguageMode(lang)}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold capitalize transition-all duration-150 ${
                    languageMode === lang
                      ? 'bg-[#222222] text-blue-400 font-bold border border-gray-800/80'
                      : 'text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  {lang === 'terms' ? 'Technical' : lang}
                </button>
              ))}
            </div>
          </div>

          {/* Narrative Content */}
          <div className="flex-1 my-3 bg-[#141414] p-4 rounded-lg border border-gray-800/50 overflow-y-auto select-text">
            {mode === 'manual' ? (
              <div className="text-xs text-neutral-300 font-medium leading-relaxed">
                <p>
                  You are currently in <span className="text-blue-400 font-bold">Manual Play</span> mode.
                </p>
                <p className="mt-2 text-neutral-400">
                  Select a Peg by clicking on it to pick up its top disk (selected peg will glow blue). Then
                  click another Peg to relocate the disk.
                </p>
                <p className="mt-2 text-neutral-400">
                  <span className="text-amber-400 font-semibold">Rules:</span> You cannot place a larger disk on
                  top of a smaller disk. Your progress is dynamically calculated relative to the optimal solving
                  path! Use the <span className="text-blue-400 font-bold">Hint</span> button if you get stuck.
                </p>
              </div>
            ) : currentStep ? (
              <div className="text-xs text-neutral-300 leading-relaxed font-sans">
                {currentStep.explanation[languageMode]}
              </div>
            ) : (
              <div className="text-xs text-neutral-500 italic font-mono">No explanation available.</div>
            )}
          </div>

          {/* Autoplay / Timeline Debugger Controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2.5 border-t border-gray-800/80">
            {mode !== 'manual' ? (
              <div className="flex items-center gap-1.5">
                {/* Prev step */}
                <button
                  onClick={handlePrevStep}
                  disabled={currentStepIndex === 0}
                  className="p-1.5 bg-[#222222] hover:bg-[#2c2c2c] border border-gray-800 text-neutral-300 rounded disabled:opacity-45 transition-colors"
                  title="Previous Step"
                >
                  <SkipBack size={13} />
                </button>

                {/* Play/Pause */}
                <button
                  onClick={() => setIsPlaying((p) => !p)}
                  className={`px-3 py-1 flex items-center gap-1.5 text-xxs font-bold rounded shadow transition-all ${
                    isPlaying
                      ? 'bg-amber-600 hover:bg-amber-500 text-white'
                      : 'bg-blue-600 hover:bg-blue-500 text-white'
                  }`}
                  title={isPlaying ? 'Pause' : 'Play / Auto Solve'}
                >
                  {isPlaying ? <Pause size={12} /> : <Play size={12} />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>

                {/* Next step */}
                <button
                  onClick={handleNextStep}
                  disabled={currentStepIndex === timeline.length - 1}
                  className="p-1.5 bg-[#222222] hover:bg-[#2c2c2c] border border-gray-800 text-neutral-300 rounded disabled:opacity-45 transition-colors"
                  title="Next Step"
                >
                  <SkipForward size={13} />
                </button>

                {/* Reset */}
                <button
                  onClick={handleResetTimeline}
                  className="p-1.5 bg-[#222222] hover:bg-[#2c2c2c] border border-gray-800 text-neutral-400 hover:text-neutral-200 rounded transition-colors"
                  title="Reset Timeline to Start"
                >
                  <RotateCcw size={13} />
                </button>
              </div>
            ) : (
              <div className="text-[10px] text-neutral-500 font-mono">
                Click rod bases or press keys <kbd className="bg-[#141414] px-1 border border-gray-800 rounded">1</kbd>,{' '}
                <kbd className="bg-[#141414] px-1 border border-gray-800 rounded">2</kbd>,{' '}
                <kbd className="bg-[#141414] px-1 border border-gray-800 rounded">3</kbd> to move disks.
              </div>
            )}

            {/* Speed slider (Hidden in manual mode) */}
            {mode !== 'manual' && (
              <div className="flex items-center gap-2.5 bg-[#141414] px-3 py-1 rounded border border-gray-800">
                <span className="text-[9px] text-neutral-500 font-bold uppercase tracking-wider">Speed:</span>
                <div className="flex gap-1">
                  {(['v-slow', 'slow', 'normal', 'fast', 'instant'] as const).map((spd) => (
                    <button
                      key={spd}
                      onClick={() => setSpeed(spd)}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold transition-all ${
                        speed === spd
                          ? 'bg-blue-600 text-white'
                          : 'text-neutral-400 hover:text-neutral-200'
                      }`}
                    >
                      {spd === 'v-slow' ? 'V.Slow' : spd === 'normal' ? 'Normal' : spd === 'instant' ? 'Instant' : spd}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* RIGHT BOTTOM PANEL (VARIABLE INSPECTOR) - 4 columns */}
        <section className="lg:col-span-4 bg-[#1a1a1a] border border-gray-800 rounded-xl p-5 flex flex-col justify-between min-h-[190px] shadow-md">
          <div className="flex items-center justify-between pb-2 border-b border-gray-800 bg-[#161616] -mx-5 -mt-5 px-4 py-2 mb-3 rounded-t-xl">
            <span className="text-neutral-300 font-bold text-xs flex items-center gap-2 uppercase tracking-wider">
              <Info size={13} className="text-blue-500" />
              <span>Variable Inspector</span>
            </span>
          </div>

          {/* Variables table list */}
          <div className="flex-1 my-3 bg-[#141414] rounded-lg p-3 border border-gray-800/50 flex flex-col justify-around text-[11px] font-mono gap-1.5">
            <div className="flex items-center justify-between py-0.5 border-b border-gray-800/40">
              <span className="text-neutral-500">n (Disk size)</span>
              <span className="text-blue-300 font-bold">
                {mode === 'manual' ? n : currentStep?.vars.n ?? n}
              </span>
            </div>
            <div className="flex items-center justify-between py-0.5 border-b border-gray-800/40">
              <span className="text-neutral-500">src / tgt / aux</span>
              <span className="text-neutral-300">
                {mode === 'manual'
                  ? 'A / C / B'
                  : `${currentStep?.vars.source ?? 'A'} / ${currentStep?.vars.target ?? 'C'} / ${
                      currentStep?.vars.auxiliary ?? 'B'
                    }`}
              </span>
            </div>
            <div className="flex items-center justify-between py-0.5 border-b border-gray-800/40">
              <span className="text-neutral-500">Recursion Depth</span>
              <div className="flex items-center gap-1.5">
                <span className="text-blue-400 font-bold">
                  {mode === 'manual' ? 0 : currentStep?.vars.depth ?? 0}
                </span>
                {/* Visual mini-depth meter bar */}
                <div className="w-16 h-1.5 bg-[#222222] border border-gray-800 rounded overflow-hidden flex">
                  {Array.from({ length: n }).map((_, i) => {
                    const activeDepth = mode === 'manual' ? 0 : currentStep?.vars.depth ?? 0;
                    const isLit = i <= activeDepth;
                    return (
                      <div
                        key={i}
                        className={`flex-1 border-r border-[#141414] h-full transition-colors ${
                          isLit ? 'bg-blue-400' : 'bg-neutral-800'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between py-0.5 border-b border-gray-800/40">
              <span className="text-neutral-500">Stack size</span>
              <span className="text-neutral-300 font-bold">
                {mode === 'manual' ? 0 : currentStep?.vars.stackSize ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between py-0.5">
              <span className="text-neutral-500">Move Progress</span>
              <span className="text-blue-400 font-bold">
                {mode === 'manual' ? manualMoveCount : currentStep?.vars.moveNumber ?? 0} /{' '}
                {totalOptimalMoves}
              </span>
            </div>
          </div>

          <div className="text-[8px] uppercase tracking-widest text-neutral-600 font-black font-mono">
            academic inspector engine v1.2
          </div>
        </section>
      </footer>

      {/* --- KEYBOARD SHORTCUTS DRAWER DIALOG --- */}
      <AnimatePresence>
        {showShortcuts && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowShortcuts(false)}
            className="fixed inset-0 bg-neutral-950/80 z-50 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
          >
            <motion.div
              initial={{ scale: 0.9, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 15 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#1a1a1a] border border-gray-800 p-6 rounded-xl max-w-md w-full shadow-2xl relative cursor-default"
            >
              <h3 className="text-md font-bold text-neutral-100 flex items-center gap-2 mb-4 uppercase tracking-wider">
                <Keyboard className="text-blue-500" size={18} />
                <span>Keyboard Shortcuts</span>
              </h3>

              <div className="flex flex-col gap-2.5 text-[11px] font-mono text-neutral-300">
                <div className="flex items-center justify-between py-1 border-b border-gray-800/40">
                  <span className="text-neutral-500">Play / Pause / Reset Manual</span>
                  <kbd className="bg-[#141414] px-1.5 py-0.5 rounded border border-gray-800 text-[10px] font-black text-blue-400">
                    Space
                  </kbd>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-gray-800/40">
                  <span className="text-neutral-500">Step Forward (Next)</span>
                  <kbd className="bg-[#141414] px-1.5 py-0.5 rounded border border-gray-800 text-[10px] font-black text-blue-400">
                    →
                  </kbd>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-gray-800/40">
                  <span className="text-neutral-500">Step Backward (Prev)</span>
                  <kbd className="bg-[#141414] px-1.5 py-0.5 rounded border border-gray-800 text-[10px] font-black text-blue-400">
                    ←
                  </kbd>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-gray-800/40">
                  <span className="text-neutral-500">Reset Current Mode</span>
                  <kbd className="bg-[#141414] px-1.5 py-0.5 rounded border border-gray-800 text-[10px] font-black text-blue-400">
                    R
                  </kbd>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-gray-800/40">
                  <span className="text-neutral-500">Fullscreen Classroom Mode</span>
                  <kbd className="bg-[#141414] px-1.5 py-0.5 rounded border border-gray-800 text-[10px] font-black text-blue-400">
                    F
                  </kbd>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-gray-800/40">
                  <span className="text-neutral-500">Toggle Game Modes</span>
                  <kbd className="bg-[#141414] px-1.5 py-0.5 rounded border border-gray-800 text-[10px] font-black text-blue-400">
                    M
                  </kbd>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-neutral-500">Manual Play Select Peg</span>
                  <div className="flex gap-1">
                    <kbd className="bg-[#141414] px-1.5 py-0.5 rounded border border-gray-800 text-[10px] font-black text-blue-400">
                      1
                    </kbd>
                    <kbd className="bg-[#141414] px-1.5 py-0.5 rounded border border-gray-800 text-[10px] font-black text-blue-400">
                      2
                    </kbd>
                    <kbd className="bg-[#141414] px-1.5 py-0.5 rounded border border-gray-800 text-[10px] font-black text-blue-400">
                      3
                    </kbd>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowShortcuts(false)}
                className="mt-6 w-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold py-2 px-4 rounded transition-colors uppercase tracking-wider"
              >
                Close Shortcuts
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
