import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  PreWriteReflectionGate,
  REFLECTION_QUESTIONS,
  ReflectionGateError,
  normalizeProjectRelativePath,
  type PreWriteReflectionInput,
  type StoredReflectionRecord,
} from './reflectionGate';

export interface ProjectFileWriteRequest {
  reflectionId?: string | null;
  path: string;
  content: string;
  changeSummary?: string;
  materialScopeChange?: boolean;
}

export interface ProjectFileModifyRequest {
  reflectionId?: string | null;
  path: string;
  search: string;
  replace: string;
  changeSummary?: string;
  materialScopeChange?: boolean;
}

export interface ProjectFileWriteResult {
  ok: true;
  path: string;
  operation: 'create' | 'modify';
  bytes: number;
  reflectionId: string;
}

/**
 * Single Studio-level project file boundary.
 * All writes/modifications pass through PreWriteReflectionGate;
 * read-only operations remain completely uninterrupted.
 */
export class ProjectFileWriter {
  readonly workspaceRoot: string;
  readonly gate: PreWriteReflectionGate;

  constructor(workspaceRoot: string, gate?: PreWriteReflectionGate) {
    this.workspaceRoot = path.resolve(workspaceRoot);
    this.gate = gate ?? new PreWriteReflectionGate(this.workspaceRoot);
  }

  submitReflection(input: PreWriteReflectionInput): StoredReflectionRecord {
    return this.gate.submitReflection(input);
  }

  getReflectionStatus() {
    return this.gate.getStatus();
  }

  /**
   * Read-only: never blocked by pre-write reflection.
   */
  readProjectFile(rawPath: string): { path: string; content: string; bytes: number } {
    const normalizedPath = normalizeProjectRelativePath(this.workspaceRoot, rawPath);
    const absPath = path.resolve(this.workspaceRoot, normalizedPath);
    if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
      throw new ReflectionGateError('INVALID_PATH', `File "${normalizedPath}" not found.`, 404);
    }
    const content = fs.readFileSync(absPath, 'utf8');
    return {
      path: normalizedPath,
      content,
      bytes: Buffer.byteLength(content, 'utf8'),
    };
  }

  writeProjectFile(req: ProjectFileWriteRequest): ProjectFileWriteResult {
    if (typeof req.content !== 'string') {
      throw new ReflectionGateError('INVALID_PATH', 'File content must be a string.', 400);
    }
    const { normalizedPath, reflection } = this.gate.authorizeWrite({
      reflectionId: req.reflectionId,
      filePath: req.path,
      changeSummary: req.changeSummary,
      materialScopeChange: req.materialScopeChange,
    });

    const absPath = path.resolve(this.workspaceRoot, normalizedPath);
    const existed = fs.existsSync(absPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, req.content, 'utf8');

    const operation = existed ? 'modify' : 'create';
    this.gate.recordWriteExecuted(reflection.id, normalizedPath, operation);

    return {
      ok: true,
      path: normalizedPath,
      operation,
      bytes: Buffer.byteLength(req.content, 'utf8'),
      reflectionId: reflection.id,
    };
  }

  modifyProjectFile(req: ProjectFileModifyRequest): ProjectFileWriteResult {
    if (typeof req.search !== 'string' || !req.search) {
      throw new ReflectionGateError('INVALID_PATH', 'search string is required.', 400);
    }
    if (typeof req.replace !== 'string') {
      throw new ReflectionGateError('INVALID_PATH', 'replace string must be a string.', 400);
    }

    const { normalizedPath, reflection } = this.gate.authorizeWrite({
      reflectionId: req.reflectionId,
      filePath: req.path,
      changeSummary: req.changeSummary,
      materialScopeChange: req.materialScopeChange,
    });

    const absPath = path.resolve(this.workspaceRoot, normalizedPath);
    if (!fs.existsSync(absPath)) {
      throw new ReflectionGateError('INVALID_PATH', `Cannot modify missing file "${normalizedPath}".`, 404);
    }

    const prev = fs.readFileSync(absPath, 'utf8');
    const matchIndex = prev.indexOf(req.search);
    if (matchIndex === -1) {
      throw new ReflectionGateError(
        'INVALID_PATH',
        `Target snippet not found in "${normalizedPath}".`,
        400,
      );
    }

    const next =
      prev.slice(0, matchIndex) + req.replace + prev.slice(matchIndex + req.search.length);
    fs.writeFileSync(absPath, next, 'utf8');
    this.gate.recordWriteExecuted(reflection.id, normalizedPath, 'modify');

    return {
      ok: true,
      path: normalizedPath,
      operation: 'modify',
      bytes: Buffer.byteLength(next, 'utf8'),
      reflectionId: reflection.id,
    };
  }
}

export function createProjectWriteRouter(writer: ProjectFileWriter): express.Router {
  const router = express.Router();
  router.use(express.json({ limit: '4mb' }));

  router.get('/reflection/status', (_req, res) => {
    res.json(writer.getReflectionStatus());
  });

  router.post('/reflection', (req, res) => {
    try {
      const reflection = writer.submitReflection(req.body as PreWriteReflectionInput);
      res.json({ ok: true, reflection });
    } catch (err) {
      if (err instanceof ReflectionGateError) {
        res.status(err.statusCode).json({
          ok: false,
          code: err.code,
          error: err.message,
          questions: REFLECTION_QUESTIONS,
        });
        return;
      }
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  router.get('/files/read', (req, res) => {
    try {
      const rawPath = String(req.query.path ?? '');
      const file = writer.readProjectFile(rawPath);
      res.json({ ok: true, ...file });
    } catch (err) {
      if (err instanceof ReflectionGateError) {
        res.status(err.statusCode).json({ ok: false, code: err.code, error: err.message });
        return;
      }
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  router.post('/files/write', (req, res) => {
    try {
      const result = writer.writeProjectFile(req.body as ProjectFileWriteRequest);
      res.json(result);
    } catch (err) {
      if (err instanceof ReflectionGateError) {
        res.status(err.statusCode).json({
          ok: false,
          code: err.code,
          error: err.message,
          questions: REFLECTION_QUESTIONS,
        });
        return;
      }
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  router.post('/files/modify', (req, res) => {
    try {
      const result = writer.modifyProjectFile(req.body as ProjectFileModifyRequest);
      res.json(result);
    } catch (err) {
      if (err instanceof ReflectionGateError) {
        res.status(err.statusCode).json({
          ok: false,
          code: err.code,
          error: err.message,
          questions: REFLECTION_QUESTIONS,
        });
        return;
      }
      res.status(500).json({ ok: false, error: (err as Error).message });
    }
  });

  return router;
}
