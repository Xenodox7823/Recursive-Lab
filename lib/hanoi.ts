export interface StackFrame {
  id: string;
  n: number;
  source: string;
  target: string;
  auxiliary: string;
  status: 'active' | 'suspended' | 'returning';
  line: number;
  path: string;
}

export interface DiskState {
  A: number[]; // e.g. [3, 2, 1] (bottom to top, so index 0 is largest)
  B: number[];
  C: number[];
}

export interface TimelineStep {
  stepIndex: number;
  line: number; // 1-indexed line of code to highlight
  stack: StackFrame[];
  vars: {
    n: number;
    source: string;
    target: string;
    auxiliary: string;
    depth: number;
    moveNumber: number;
    stackSize: number;
  };
  explanation: {
    english: string;
    terms: string;
    teacher: string;
  };
  diskState: DiskState;
  moveDetails?: { from: string; to: string; disk: number } | null;
  flowArrow?: 'enter' | 'suspend' | 'call' | 'return' | 'resume' | null;
  activeNodeId: string;
  completedNodeIds: string[];
}

export interface CallNode {
  id: string;
  label: string;
  n: number;
  source: string;
  target: string;
  auxiliary: string;
  x?: number;
  y?: number;
  children: CallNode[];
}

/**
 * Pre-builds the static tree of recursive calls.
 */
export function buildCallTree(n: number, src: string, tgt: string, aux: string, path = 'root'): CallNode {
  if (n === 1) {
    return {
      id: path,
      label: `solveHanoi(1, ${src}, ${tgt}, ${aux})`,
      n: 1,
      source: src,
      target: tgt,
      auxiliary: aux,
      children: [],
    };
  }

  return {
    id: path,
    label: `solveHanoi(${n}, ${src}, ${tgt}, ${aux})`,
    n,
    source: src,
    target: tgt,
    auxiliary: aux,
    children: [
      buildCallTree(n - 1, src, aux, tgt, `${path}.L`),
      buildCallTree(n - 1, aux, tgt, src, `${path}.R`),
    ],
  };
}

/**
 * Assigns X/Y coordinates to call tree nodes using in-order traversal.
 */
export function assignCallTreeCoords(node: CallNode, depth: number, state: { count: number }) {
  if (node.children.length > 0) {
    assignCallTreeCoords(node.children[0], depth + 1, state);
  }

  node.x = state.count++;
  node.y = depth;

  if (node.children.length > 1) {
    assignCallTreeCoords(node.children[1], depth + 1, state);
  }
}

/**
 * Generates the full execution step timeline for Tower of Hanoi recursion.
 */
export function generateTimeline(n: number): TimelineStep[] {
  const timeline: TimelineStep[] = [];
  const currentStack: StackFrame[] = [];

  // Initialize disks on peg A
  const diskState: DiskState = {
    A: Array.from({ length: n }, (_, i) => n - i),
    B: [],
    C: [],
  };

  let moveNumber = 0;
  let frameIdCounter = 0;
  const completedSet = new Set<string>();

  function cloneStack(): StackFrame[] {
    return currentStack.map((f) => ({ ...f }));
  }

  function cloneDisks(): DiskState {
    return {
      A: [...diskState.A],
      B: [...diskState.B],
      C: [...diskState.C],
    };
  }

  function record(
    line: number,
    explanation: { english: string; terms: string; teacher: string },
    flowArrow?: 'enter' | 'suspend' | 'call' | 'return' | 'resume' | null,
    moveDetails?: { from: string; to: string; disk: number } | null,
    nodePathOverride?: string
  ) {
    const activeFrame = currentStack[currentStack.length - 1];
    if (activeFrame) {
      activeFrame.line = line;
    }

    const activeNodeId = nodePathOverride || (activeFrame ? activeFrame.path : 'root');

    timeline.push({
      stepIndex: timeline.length,
      line,
      stack: cloneStack(),
      vars: {
        n: activeFrame ? activeFrame.n : n,
        source: activeFrame ? activeFrame.source : 'A',
        target: activeFrame ? activeFrame.target : 'C',
        auxiliary: activeFrame ? activeFrame.auxiliary : 'B',
        depth: currentStack.length > 0 ? currentStack.length - 1 : 0,
        moveNumber,
        stackSize: currentStack.length,
      },
      explanation,
      diskState: cloneDisks(),
      moveDetails,
      flowArrow: flowArrow || null,
      activeNodeId,
      completedNodeIds: Array.from(completedSet),
    });
  }

  function runHanoi(currentN: number, src: string, tgt: string, aux: string, path = 'root') {
    const myId = `frame_${frameIdCounter++}`;

    // 1. Enter the function
    const parentFrame = currentStack[currentStack.length - 1];
    if (parentFrame) {
      parentFrame.status = 'suspended';
      parentFrame.line = 6; // Suspended at the first recursive call site
    }

    const newFrame: StackFrame = {
      id: myId,
      n: currentN,
      source: src,
      target: tgt,
      auxiliary: aux,
      status: 'active',
      line: 1,
      path,
    };
    currentStack.push(newFrame);

    record(
      1,
      {
        english: `Function solveHanoi(n=${currentN}, source=${src}, target=${tgt}, auxiliary=${aux}) begins.`,
        terms: `Function activation record pushed onto the stack. Parameters: n=${currentN}, source=${src}, target=${tgt}, auxiliary=${aux}. Depth level ${currentStack.length - 1}.`,
        teacher: `Let's watch! A new function instance called solveHanoi starts up with n=${currentN} disks. Its goal is to move these disks from Peg ${src} to Peg ${tgt}.`,
      },
      'enter',
      null,
      path
    );

    // 2. Check base case
    record(
      2,
      {
        english: `We check if n (${currentN}) is equal to 1.`,
        terms: `Evaluating conditional expression: n === 1 where current local scope n = ${currentN}.`,
        teacher: `Now we check our stopping condition. Do we have only a single disk left (n === 1)? In this frame, n = ${currentN}.`,
      },
      null,
      null,
      path
    );

    if (currentN === 1) {
      // Base case reached - move disk
      record(
        3,
        {
          english: `Base case reached! We can immediately move disk 1 from ${src} to ${tgt}.`,
          terms: `Conditional evaluated to true. Invoking move(${src}, ${tgt}) within the base case scope.`,
          teacher: `Excellent! We've hit the base case (n = 1). Since there's only one disk, there are no smaller disks blocking it. We can move it directly from Peg ${src} to Peg ${tgt}!`,
        },
        null,
        null,
        path
      );

      // Execute actual move
      const disk = diskState[src as 'A' | 'B' | 'C'].pop()!;
      diskState[tgt as 'A' | 'B' | 'C'].push(disk);
      moveNumber++;

      record(
        3,
        {
          english: `Disk 1 moves from ${src} to ${tgt}.`,
          terms: `State change: Disk 1 popped from peg ${src} stack and pushed to peg ${tgt} stack. Total moves = ${moveNumber}.`,
          teacher: `Look! Disk 1 slides gracefully off Peg ${src} and lands safely on Peg ${tgt}. That's one move closer to our goal!`,
        },
        null,
        { from: src, to: tgt, disk },
        path
      );

      // Base case - return
      newFrame.status = 'returning';
      record(
        4,
        {
          english: `Returning from solveHanoi(1, ${src}, ${tgt}, ${aux}).`,
          terms: `Base case execution finished. Popping activation record ${myId} from the call stack and restoring parent scope.`,
          teacher: `With its work complete, this base case function returns. It pops off the stack, and we hand control back to the waiting parent function.`,
        },
        'return',
        null,
        path
      );

      completedSet.add(path);
      currentStack.pop();
      const resumedFrame = currentStack[currentStack.length - 1];
      if (resumedFrame) {
        resumedFrame.status = 'active';
      }
      return;
    }

    // 3. Recursive call 1 (Lines 6)
    record(
      6,
      {
        english: `To move disk ${currentN}, we must first move the top ${currentN - 1} disks from ${src} to ${aux} to clear the way. Calling solveHanoi(${currentN - 1}, ${src}, ${aux}, ${tgt}).`,
        terms: `Invoking first recursive call with parameters n=${currentN - 1}, source=${src}, target=${aux}, auxiliary=${tgt}. Current frame enters suspended state.`,
        teacher: `Wait, we have a problem: disk ${currentN} is blocked by ${currentN - 1} smaller disks! We must temporarily pause this function and ask a new recursive instance to move those ${currentN - 1} smaller disks to Peg ${aux} so we can get them out of the way.`,
      },
      'call',
      null,
      path
    );

    // Recurse Left
    runHanoi(currentN - 1, src, aux, tgt, `${path}.L`);

    // After Recurse 1 returns, we resume
    const myFrameAfter1 = currentStack.find((f) => f.id === myId);
    if (myFrameAfter1) {
      myFrameAfter1.status = 'active';
      myFrameAfter1.line = 7;
    }

    record(
      7,
      {
        english: `The top ${currentN - 1} disks are out of the way. We can now move the largest disk (disk ${currentN}) from ${src} to ${tgt}.`,
        terms: `Execution resumed in parent frame ${myId} at line 7 after first recursive call returned. Ready to execute move(${src}, ${tgt}).`,
        teacher: `Welcome back to our suspended function! The helper we called has finished moving those ${currentN - 1} smaller disks to Peg ${aux}. Now, disk ${currentN} is completely free on Peg ${src}, and Peg ${tgt} is ready. Let's move disk ${currentN}!`,
      },
      'resume',
      null,
      path
    );

    // Execute largest disk move
    const disk = diskState[src as 'A' | 'B' | 'C'].pop()!;
    diskState[tgt as 'A' | 'B' | 'C'].push(disk);
    moveNumber++;

    record(
      7,
      {
        english: `Disk ${currentN} moved from ${src} to ${tgt}.`,
        terms: `State change: Disk ${currentN} relocated from peg ${src} to peg ${tgt}. Global move counter incremented to ${moveNumber}.`,
        teacher: `The big moment! We slide the largest disk ${currentN} directly from Peg ${src} to Peg ${tgt}. It fits perfectly at the bottom of our target peg.`,
      },
      null,
      { from: src, to: tgt, disk },
      path
    );

    // 4. Recursive call 2 (Line 8)
    if (myFrameAfter1) {
      myFrameAfter1.line = 8;
    }

    record(
      8,
      {
        english: `Now, we must move those ${currentN - 1} disks we parked on ${aux} back on top of ${tgt}. Calling solveHanoi(${currentN - 1}, ${aux}, ${tgt}, ${src}).`,
        terms: `Invoking second recursive call with parameters n=${currentN - 1}, source=${aux}, target=${tgt}, auxiliary=${src}. Parent frame is suspended.`,
        teacher: `We are almost there! The largest disk is on the target peg, but the other ${currentN - 1} smaller disks are still sitting on the auxiliary peg. We pause again and call another recursive instance to move those disks from Peg ${aux} on top of Peg ${tgt}.`,
      },
      'call',
      null,
      path
    );

    // Recurse Right
    runHanoi(currentN - 1, aux, tgt, src, `${path}.R`);

    // After Recurse 2 returns, we resume and prepare to exit
    const myFrameAfter2 = currentStack.find((f) => f.id === myId);
    if (myFrameAfter2) {
      myFrameAfter2.status = 'active';
      myFrameAfter2.line = 9;
    }

    record(
      9,
      {
        english: `All ${currentN} disks are now successfully placed on Peg ${tgt}. This function call is complete.`,
        terms: `Execution resumed in frame ${myId} at line 9. Second recursive call returned successfully. Both subproblems resolved.`,
        teacher: `Success! The smaller disks have been placed on top of the largest disk. All ${currentN} disks are now perfectly stacked on Peg ${tgt}! This function instance has completed its mission.`,
      },
      'resume',
      null,
      path
    );

    if (myFrameAfter2) {
      myFrameAfter2.status = 'returning';
    }

    record(
      9,
      {
        english: `Returning from solveHanoi(${currentN}, ${src}, ${tgt}, ${aux}).`,
        terms: `Function solveHanoi(${currentN}, ${src}, ${tgt}, ${aux}) returns. Activation record ${myId} popped from stack.`,
        teacher: `We pop this instance off the call stack and return control back to whoever called us, moving back up a level of recursion.`,
      },
      'return',
      null,
      path
    );

    completedSet.add(path);
    currentStack.pop();
    const resumedFrame = currentStack[currentStack.length - 1];
    if (resumedFrame) {
      resumedFrame.status = 'active';
    }
  }

  // Run the full simulator
  runHanoi(n, 'A', 'C', 'B');

  // Final success step with empty stack
  timeline.push({
    stepIndex: timeline.length,
    line: 9,
    stack: [],
    vars: {
      n,
      source: 'A',
      target: 'C',
      auxiliary: 'B',
      depth: 0,
      moveNumber,
      stackSize: 0,
    },
    explanation: {
      english: `All disks have been successfully relocated from Peg A to Peg C! The puzzle is fully solved in the minimum of ${moveNumber} moves.`,
      terms: `Recursion tree fully executed. Activation stack is empty. Final state matches goal configuration. Proof of optimal move count: 2^n - 1 = ${Math.pow(2, n) - 1} moves.`,
      teacher: `And there we have it, class! By dividing the problem recursively, we successfully moved all ${n} disks. Notice how the call stack is completely empty now. The recursive algorithm has run its course, and our classroom demonstration is a success!`,
    },
    diskState: cloneDisks(),
    moveDetails: null,
    flowArrow: 'return',
    activeNodeId: 'root',
    completedNodeIds: Array.from(completedSet),
  });

  return timeline;
}

/**
 * Analytical solver to find the optimal next move from ANY valid board state.
 * Returns { from: number, to: number } (0 for A, 1 for B, 2 for C) or null.
 */
export function getOptimalMove(positions: number[], n: number, targetRod: number): { from: number; to: number } | null {
  function getMoveForSubproblem(k: number, target: number): { from: number; to: number } | null {
    if (k < 0) return null;

    const current = positions[k];
    if (current === target) {
      // Largest disk is already on the target rod, solve the subproblem for k-1 disks
      return getMoveForSubproblem(k - 1, target);
    }

    // To move disk k from current to target, all smaller disks must be on the auxiliary rod
    const auxiliary = 3 - current - target;

    let allOnAux = true;
    for (let i = 0; i < k; i++) {
      if (positions[i] !== auxiliary) {
        allOnAux = false;
        break;
      }
    }

    if (allOnAux) {
      // Smallest disks are all in place on auxiliary, we can make the optimal move
      return { from: current, to: target };
    } else {
      // We must first move the smaller disks to the auxiliary rod
      return getMoveForSubproblem(k - 1, auxiliary);
    }
  }

  return getMoveForSubproblem(n - 1, targetRod);
}
