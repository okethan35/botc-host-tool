import type { Role as PrismaRole } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { parseScriptFile, summarizeScript } from 'shared';
import type { ParsedScriptFile, Script } from 'shared';
import { prisma } from '../db/prisma';
import { generateUniqueScriptCode } from '../services/joinCode';
import { toSharedRole } from '../services/roles';
import { generateHostToken } from '../services/session';

export const scriptsRouter = Router();

/** Scripts are always loaded with their roles, so homebrew ones can be sent along. */
const WITH_ROLES = { roles: { select: { role: true } } } as const;

function toSharedScript(script: {
  id: string;
  name: string;
  isPreset: boolean;
  code: string | null;
  roles: { role: PrismaRole }[];
}): Script {
  return {
    id: script.id,
    name: script.name,
    isPreset: script.isPreset,
    code: script.code,
    roleIds: script.roles.map((r) => r.role.id),
    customRoles: script.roles.filter((r) => r.role.catalogKey === null).map((r) => toSharedRole(r.role)),
  };
}

/** Validates a submitted selection and returns the resolved role rows. */
async function resolveSelection(roleIds: unknown): Promise<{ error: string } | { roles: PrismaRole[] }> {
  if (!Array.isArray(roleIds) || roleIds.some((id) => typeof id !== 'string')) {
    return { error: 'roleIds must be an array of role ids.' };
  }
  const unique = [...new Set(roleIds as string[])];
  if (unique.length === 0) return { error: 'A script needs at least one role.' };

  const roles = await prisma.role.findMany({ where: { id: { in: unique } } });
  if (roles.length !== unique.length) {
    const found = new Set(roles.map((r) => r.id));
    const missing = unique.filter((id) => !found.has(id));
    return { error: `Unknown role id(s): ${missing.join(', ')}.` };
  }
  if (!roles.some((r) => r.team === 'demon')) {
    return { error: 'A script needs at least one Demon.' };
  }
  return { roles };
}

function readName(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, 60) : '';
}

/** GET /api/roles - the full catalog, for the script builder. */
scriptsRouter.get('/roles', async (_req, res) => {
  try {
    const roles = await prisma.role.findMany({
      where: { catalogKey: { not: null } },
      orderBy: [{ team: 'asc' }, { name: 'asc' }],
    });
    res.json({ roles: roles.map(toSharedRole) });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

/** GET /api/scripts - official presets only. Custom scripts are code-addressed. */
scriptsRouter.get('/scripts', async (_req, res) => {
  try {
    const scripts = await prisma.script.findMany({
      where: { isPreset: true },
      include: WITH_ROLES,
      orderBy: { name: 'asc' },
    });
    res.json({ scripts: scripts.map(toSharedScript) });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

/** GET /api/scripts/:code - load a saved script by its share code. */
scriptsRouter.get('/scripts/:code', async (req, res) => {
  try {
    const code = (req.params.code ?? '').toUpperCase();
    const script = await prisma.script.findUnique({
      where: { code },
      include: WITH_ROLES,
    });
    if (!script) {
      res.status(404).json({ error: 'No saved script with that code.' });
      return;
    }
    res.json({ script: toSharedScript(script) });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

/** POST /api/scripts - save a new custom script, returning its share code. */
scriptsRouter.post('/scripts', async (req, res) => {
  try {
    const name = readName(req.body?.name) || 'Untitled script';
    const resolved = await resolveSelection(req.body?.roleIds);
    if ('error' in resolved) {
      res.status(400).json({ error: resolved.error });
      return;
    }

    const code = await generateUniqueScriptCode();
    const ownerToken = generateHostToken();
    const script = await prisma.script.create({
      data: {
        name,
        isPreset: false,
        code,
        ownerToken,
        roles: { create: resolved.roles.map((r) => ({ roleId: r.id })) },
      },
      include: WITH_ROLES,
    });

    res.status(201).json({
      script: toSharedScript(script),
      ownerToken,
      summary: summarizeScript(resolved.roles.map(toSharedRole)),
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

/**
 * POST /api/scripts/import - save an uploaded script file as a custom script.
 * Homebrew characters defined in the file become Role rows of their own,
 * outside the global catalog.
 */
scriptsRouter.post('/scripts/import', async (req, res) => {
  try {
    const catalog = await prisma.role.findMany({
      where: { catalogKey: { not: null } },
      select: { id: true, name: true, team: true, abilityText: true },
    });
    let parsed: ParsedScriptFile;
    try {
      parsed = parseScriptFile(req.body?.script, catalog);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
      return;
    }

    const { catalogRoleIds, homebrew, skipped } = parsed;
    const hasDemon =
      homebrew.some((r) => r.team === 'demon') ||
      catalog.some((r) => r.team === 'demon' && catalogRoleIds.includes(r.id));
    if (!hasDemon) {
      res.status(400).json({ error: 'No Demon found in that file. Is it a Blood on the Clocktower script?' });
      return;
    }

    const code = await generateUniqueScriptCode();
    const ownerToken = generateHostToken();
    const script = await prisma.script.create({
      data: {
        name: parsed.name ?? (readName(req.body?.fallbackName) || 'Uploaded script'),
        isPreset: false,
        code,
        ownerToken,
        roles: {
          create: [
            ...catalogRoleIds.map((id) => ({ role: { connect: { id } } })),
            ...homebrew.map(({ setupEffect, ...fields }) => ({
              role: {
                create: {
                  ...fields,
                  faqText: '',
                  setupEffect: setupEffect ? (setupEffect as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
                },
              },
            })),
          ],
        },
      },
      include: WITH_ROLES,
    });

    res.status(201).json({ script: toSharedScript(script), ownerToken, skipped });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

/** PUT /api/scripts/:code - overwrite a saved script; requires its ownerToken. */
scriptsRouter.put('/scripts/:code', async (req, res) => {
  try {
    const code = (req.params.code ?? '').toUpperCase();
    const existing = await prisma.script.findUnique({ where: { code } });
    if (!existing) {
      res.status(404).json({ error: 'No saved script with that code.' });
      return;
    }
    if (existing.isPreset) {
      res.status(403).json({ error: 'Official scripts cannot be edited - save a copy instead.' });
      return;
    }
    if (!existing.ownerToken || req.body?.ownerToken !== existing.ownerToken) {
      res.status(403).json({ error: 'You do not own this script - save a copy instead.' });
      return;
    }

    const resolved = await resolveSelection(req.body?.roleIds);
    if ('error' in resolved) {
      res.status(400).json({ error: resolved.error });
      return;
    }
    const name = readName(req.body?.name) || existing.name;

    // Replace membership wholesale - simpler than diffing and the row count is small.
    const [, , script] = await prisma.$transaction([
      prisma.scriptRole.deleteMany({ where: { scriptId: existing.id } }),
      prisma.scriptRole.createMany({
        data: resolved.roles.map((r) => ({ scriptId: existing.id, roleId: r.id })),
      }),
      prisma.script.update({
        where: { id: existing.id },
        data: { name },
        include: WITH_ROLES,
      }),
    ]);

    res.json({
      script: toSharedScript(script),
      summary: summarizeScript(resolved.roles.map(toSharedRole)),
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});
