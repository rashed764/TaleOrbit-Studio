import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const REFLECTION_QUESTIONS = [
  '1. What exactly am I going to implement?',
  '2. Why did I choose this approach?',
  '3. Is this really the best approach for the intended result?',
  '4. What weaknesses, mistakes, or unexpected problems could occur?',
  '5. Could I achieve a better result using another approach?',
  '6. How will this change affect the final video?',
  '7. How will I check that my implementation works correctly?',
] as const;

export type ReflectionDecision = 'keep' | 'improve' | 'change';

export interface ReflectionAnswers {
  whatToImplement: string;
  whyChosen: string;
  isBestApproach: string;
  weaknessesAndRisks: string;
  alternativeConsidered: string;
  impactOnFinalVideo: string;
  verificationPlan: string;
}

export interface DeclaredFileScope {
  path: string;
  intendedChange: string;
}

export interface PreWriteReflectionInput {
  answers: ReflectionAnswers;
  decision: ReflectionDecision;
  finalPlanSummary: string;
  declaredFiles: DeclaredFileScope[];
}

export interface StoredReflectionRecord {
  id: string;
  createdAt: string;
  answers: ReflectionAnswers;
  decision: ReflectionDecision;
  finalPlanSummary: string;
  declaredFiles: DeclaredFileScope[];
  writesExecuted: Array<{
    path: string;
    operation: 'create' | 'modify' | 'delete';
    timestamp: string;
  }>;
}

export interface ReflectionGateState {
  version: 1;
  reflections: Record<string, StoredReflectionRecord>;
  latestReflectionId: string | null;
}

export class ReflectionGateError extends Error {
  readonly code:
    | 'REFLECTION_REQUIRED'
    | 'INVALID_REFLECTION'
    | 'SCOPE_VIOLATION'
    | 'MATERIAL_PLAN_CHANGE'
    | 'INVALID_PATH';
  readonly statusCode: number;
  readonly questions = REFLECTION_QUESTIONS;

  constructor(
    code:
      | 'REFLECTION_REQUIRED'
      | 'INVALID_REFLECTION'
      | 'SCOPE_VIOLATION'
      | 'MATERIAL_PLAN_CHANGE'
      | 'INVALID_PATH',
    message: string,
    statusCode = 409,
  ) {
    super(message);
    this.name = 'ReflectionGateError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function normalizeProjectRelativePath(workspaceRoot: string, rawPath: string): string {
  if (typeof rawPath !== 'string' || !rawPath.trim()) {
    throw new ReflectionGateError('INVALID_PATH', 'File path must be a non-empty string.', 400);
  }
  const trimmed = rawPath.trim();
  if (path.isAbsolute(trimmed)) {
    throw new ReflectionGateError(
      'INVALID_PATH',
      'Project file path must be relative to the workspace root.',
      400,
    );
  }

  const rootResolved = path.resolve(workspaceRoot);
  const rootPrefix = rootResolved.endsWith(path.sep) ? rootResolved : `${rootResolved}${path.sep}`;
  const targetResolved = path.resolve(rootResolved, trimmed);

  if (!targetResolved.startsWith(rootPrefix)) {
    throw new ReflectionGateError(
      'INVALID_PATH',
      `Path "${rawPath}" escapes workspace root.`,
      400,
    );
  }

  const relPosix = path.relative(rootResolved, targetResolved).split(path.sep).join('/');
  if (
    !relPosix ||
    relPosix === '.taleorbit' ||
    relPosix.startsWith('.taleorbit/') ||
    relPosix === '.git' ||
    relPosix.startsWith('.git/') ||
    relPosix === 'node_modules' ||
    relPosix.startsWith('node_modules/')
  ) {
    throw new ReflectionGateError(
      'INVALID_PATH',
      `Path "${relPosix}" is a protected internal directory and cannot be modified through project writes.`,
      400,
    );
  }

  return relPosix;
}

function tokenizeIntent(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  return new Set(tokens);
}

/**
 * Checks whether a write's change summary materially diverges from the declared
 * intended change, requiring a fresh reflection round without judging creative merit.
 */
export function isMateriallyDifferentIntent(declaredIntent: string, actualIntent: string): boolean {
  const a = declaredIntent.trim();
  const b = actualIntent.trim();
  if (!b || a.toLowerCase() === b.toLowerCase()) return false;

  const setA = tokenizeIntent(a);
  const setB = tokenizeIntent(b);
  if (setA.size === 0 || setB.size === 0) return a.toLowerCase() !== b.toLowerCase();

  let intersection = 0;
  for (const tok of setA) {
    if (setB.has(tok)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  const jaccard = union > 0 ? intersection / union : 0;
  return jaccard < 0.25;
}

export class PreWriteReflectionGate {
  readonly workspaceRoot: string;
  readonly ledgerPath: string;

  constructor(workspaceRoot: string, ledgerRelPath = '.taleorbit/reflection-gate.json') {
    this.workspaceRoot = path.resolve(workspaceRoot);
    this.ledgerPath = path.resolve(this.workspaceRoot, ledgerRelPath);
  }

  private loadState(): ReflectionGateState {
    try {
      if (fs.existsSync(this.ledgerPath)) {
        const parsed = JSON.parse(fs.readFileSync(this.ledgerPath, 'utf8')) as ReflectionGateState;
        if (parsed && parsed.version === 1 && parsed.reflections) {
          return parsed;
        }
      }
    } catch {
      // Recover cleanly with empty state if ledger was not initialized yet
    }
    return { version: 1, reflections: {}, latestReflectionId: null };
  }

  private saveState(state: ReflectionGateState): void {
    fs.mkdirSync(path.dirname(this.ledgerPath), { recursive: true });
    fs.writeFileSync(this.ledgerPath, JSON.stringify(state, null, 2), 'utf8');
  }

  submitReflection(input: PreWriteReflectionInput): StoredReflectionRecord {
    if (!input || typeof input !== 'object') {
      throw new ReflectionGateError('INVALID_REFLECTION', 'Reflection payload is required.', 400);
    }

    const { answers, decision, finalPlanSummary, declaredFiles } = input;
    if (!answers || typeof answers !== 'object') {
      throw new ReflectionGateError(
        'INVALID_REFLECTION',
        'All 7 pre-write reflection questions must be answered.',
        400,
      );
    }

    const requiredFields: Array<keyof ReflectionAnswers> = [
      'whatToImplement',
      'whyChosen',
      'isBestApproach',
      'weaknessesAndRisks',
      'alternativeConsidered',
      'impactOnFinalVideo',
      'verificationPlan',
    ];
    for (let i = 0; i < requiredFields.length; i++) {
      const key = requiredFields[i];
      const val = answers[key];
      if (typeof val !== 'string' || val.trim().length < 3) {
        throw new ReflectionGateError(
          'INVALID_REFLECTION',
          `Reflection question incomplete (${REFLECTION_QUESTIONS[i]}).`,
          400,
        );
      }
    }

    if (decision !== 'keep' && decision !== 'improve' && decision !== 'change') {
      throw new ReflectionGateError(
        'INVALID_REFLECTION',
        'Post-reflection decision must be "keep", "improve", or "change".',
        400,
      );
    }

    if (typeof finalPlanSummary !== 'string' || finalPlanSummary.trim().length < 3) {
      throw new ReflectionGateError(
        'INVALID_REFLECTION',
        'finalPlanSummary must describe the Agent decision after reflection.',
        400,
      );
    }

    if (!Array.isArray(declaredFiles) || declaredFiles.length === 0) {
      throw new ReflectionGateError(
        'INVALID_REFLECTION',
        'At least one target file path and intendedChange must be declared in advance.',
        400,
      );
    }

    const normalizedScope: DeclaredFileScope[] = declaredFiles.map((entry) => {
      if (!entry || typeof entry.intendedChange !== 'string' || entry.intendedChange.trim().length < 3) {
        throw new ReflectionGateError(
          'INVALID_REFLECTION',
          'Each declared file scope requires a non-empty intendedChange.',
          400,
        );
      }
      return {
        path: normalizeProjectRelativePath(this.workspaceRoot, entry.path),
        intendedChange: entry.intendedChange.trim(),
      };
    });

    const record: StoredReflectionRecord = {
      id: `refl_${crypto.randomUUID().slice(0, 12)}`,
      createdAt: new Date().toISOString(),
      answers: {
        whatToImplement: answers.whatToImplement.trim(),
        whyChosen: answers.whyChosen.trim(),
        isBestApproach: answers.isBestApproach.trim(),
        weaknessesAndRisks: answers.weaknessesAndRisks.trim(),
        alternativeConsidered: answers.alternativeConsidered.trim(),
        impactOnFinalVideo: answers.impactOnFinalVideo.trim(),
        verificationPlan: answers.verificationPlan.trim(),
      },
      decision,
      finalPlanSummary: finalPlanSummary.trim(),
      declaredFiles: normalizedScope,
      writesExecuted: [],
    };

    const state = this.loadState();
    state.reflections[record.id] = record;
    state.latestReflectionId = record.id;
    this.saveState(state);

    return record;
  }

  authorizeWrite(params: {
    reflectionId?: string | null;
    filePath: string;
    changeSummary?: string;
    materialScopeChange?: boolean;
  }): { normalizedPath: string; reflection: StoredReflectionRecord } {
    const normalizedPath = normalizeProjectRelativePath(this.workspaceRoot, params.filePath);

    if (!params.reflectionId || typeof params.reflectionId !== 'string') {
      throw new ReflectionGateError(
        'REFLECTION_REQUIRED',
        'Pre-write reflection required before creating or modifying project files.',
        409,
      );
    }

    const state = this.loadState();
    const record = state.reflections[params.reflectionId];
    if (!record) {
      throw new ReflectionGateError(
        'REFLECTION_REQUIRED',
        `Reflection "${params.reflectionId}" not found. Complete pre-write reflection first.`,
        409,
      );
    }

    const declared = record.declaredFiles.find((d) => d.path === normalizedPath);
    if (!declared) {
      throw new ReflectionGateError(
        'SCOPE_VIOLATION',
        `File "${normalizedPath}" is outside the declared reflection scope (${record.declaredFiles.map((d) => d.path).join(', ')}). Reflect again before modifying out-of-scope files.`,
        409,
      );
    }

    if (params.materialScopeChange === true) {
      throw new ReflectionGateError(
        'MATERIAL_PLAN_CHANGE',
        'Plan changed materially. Complete a new pre-write reflection before writing.',
        409,
      );
    }

    if (
      typeof params.changeSummary === 'string' &&
      params.changeSummary.trim().length > 0 &&
      isMateriallyDifferentIntent(declared.intendedChange, params.changeSummary)
    ) {
      throw new ReflectionGateError(
        'MATERIAL_PLAN_CHANGE',
        `Intended change for "${normalizedPath}" materially differs from declared reflection scope ("${declared.intendedChange}"). Complete a new reflection first.`,
        409,
      );
    }

    return { normalizedPath, reflection: record };
  }

  recordWriteExecuted(
    reflectionId: string,
    normalizedPath: string,
    operation: 'create' | 'modify' | 'delete',
  ): void {
    const state = this.loadState();
    const record = state.reflections[reflectionId];
    if (!record) return;
    record.writesExecuted.push({
      path: normalizedPath,
      operation,
      timestamp: new Date().toISOString(),
    });
    this.saveState(state);
  }

  getStatus(): {
    questions: readonly string[];
    latestReflectionId: string | null;
    reflectionCount: number;
    latestReflection: StoredReflectionRecord | null;
  } {
    const state = this.loadState();
    return {
      questions: REFLECTION_QUESTIONS,
      latestReflectionId: state.latestReflectionId,
      reflectionCount: Object.keys(state.reflections).length,
      latestReflection: state.latestReflectionId
        ? state.reflections[state.latestReflectionId] ?? null
        : null,
    };
  }
}
