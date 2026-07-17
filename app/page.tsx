'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GraduationCap, ArrowRight, Play, BookOpen, Layers } from 'lucide-react';
import HanoiTutor from '../components/HanoiTutor';

export default function Home() {
  const [started, setStarted] = useState<boolean>(true);

  return (
    <main className="min-h-screen bg-[#111111] text-neutral-100 flex flex-col justify-center">
      <AnimatePresence mode="wait">
        {!started ? (
          /* ========================================================
             HERO SECTION (CLASSROOM INTRODUCTION)
             ======================================================== */
          <motion.div
            key="hero"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="max-w-4xl mx-auto px-6 py-12 md:py-24 text-center flex flex-col items-center justify-center"
          >
            {/* Visual Icon Badge */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="mb-6 flex items-center justify-center gap-2 bg-blue-900/20 border border-blue-500/30 px-4 py-1.5 rounded-full text-blue-400 text-xs font-semibold tracking-wide"
            >
              <GraduationCap size={14} />
              <span className="uppercase tracking-widest text-[10px]">Computer Science Education Suite</span>
            </motion.div>

            {/* Headline */}
            <h1 className="text-4xl md:text-6xl font-black tracking-tight leading-tight bg-gradient-to-r from-white via-neutral-100 to-neutral-500 bg-clip-text text-transparent uppercase">
              Recursion Lab <span className="text-blue-500 font-light">/ Hanoi</span>
            </h1>

            {/* Subheading */}
            <p className="mt-6 text-sm text-neutral-400 max-w-2xl leading-relaxed">
              A university-grade, high-fidelity interactive simulation laboratory. Synchronize step-by-step 
              recursive activations with graphical disk layouts, real-time call stack logs, variable scopes, 
              and narrative explanations.
            </p>

            {/* Feature Bento overview in Hero */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full mt-12 mb-10 max-w-3xl">
              <div className="bg-[#1a1a1a] border border-gray-800 p-5 rounded-xl text-left shadow-md">
                <div className="text-blue-500 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 mb-2">
                  <Play size={13} />
                  <span>Manual & Sandbox Play</span>
                </div>
                <p className="text-[11px] text-neutral-500 leading-relaxed">
                  Interactive drag/click moves, strict rule compliance enforcement, dynamic optimal-path hints, and historical state undos.
                </p>
              </div>

              <div className="bg-[#1a1a1a] border border-gray-800 p-5 rounded-xl text-left shadow-md">
                <div className="text-blue-500 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 mb-2">
                  <Layers size={13} />
                  <span>Call Stack Visualizer</span>
                </div>
                <p className="text-[11px] text-neutral-500 leading-relaxed">
                  Inspect function scopes, stack frames, and parameter changes live as functions push, pause, and pop.
                </p>
              </div>

              <div className="bg-[#1a1a1a] border border-gray-800 p-5 rounded-xl text-left shadow-md">
                <div className="text-blue-500 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 mb-2">
                  <BookOpen size={13} />
                  <span>Dynamic Narration</span>
                </div>
                <p className="text-[11px] text-neutral-500 leading-relaxed">
                  Toggle between friendly explanations, strict CS notation, or a narrative teacher voice that guides you like an instructor.
                </p>
              </div>
            </div>

            {/* CTA Button */}
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setStarted(true)}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-bold px-8 py-3.5 rounded-xl shadow-lg shadow-blue-500/15 cursor-pointer text-xs md:text-sm uppercase tracking-wider transition-all"
            >
              <span>Enter Laboratory</span>
              <ArrowRight size={14} />
            </motion.button>
          </motion.div>
        ) : (
          /* ========================================================
             ACTIVE LAB INTERFACE
             ======================================================== */
          <motion.div
            key="tutor"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="w-full h-full"
          >
            <HanoiTutor />
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
